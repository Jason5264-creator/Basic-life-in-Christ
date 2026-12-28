#!/usr/bin/env python3
"""성서유니온(SU) 매일성경 QT 읽기표를 받아 data/daily-bible-plan.json 에 저장합니다.

- 날짜별 성경 본문 범위(책·장·절)만 모읍니다. 본문 글이나 해설은 가져오지 않습니다.
- 표준 라이브러리만 사용합니다. (pip 설치 필요 없음)
- 이번 달과 다음 달을 받아, 이미 저장된 지난 달 기록은 그대로 두고 합칩니다.
- 페이지 구조가 바뀌었거나 자료가 비어 있으면 기존 파일을 건드리지 않고 실패합니다.

쓰는 법:
    python3 scripts/fetch_daily_bible_plan.py             # 받아서 저장
    python3 scripts/fetch_daily_bible_plan.py --dry-run   # 저장하지 않고 확인만
    python3 scripts/fetch_daily_bible_plan.py --date 2026-12-28
"""
from __future__ import annotations

import argparse
import calendar
import datetime as dt
import json
import os
import re
import sys
import tempfile
import time
import urllib.parse
import urllib.request
from html.parser import HTMLParser
from pathlib import Path

BASE_URL = "http://su.or.kr/03bible/daily/bibleCalendar.do"
ROOT = Path(__file__).resolve().parent.parent
OUT_PATH = ROOT / "data" / "daily-bible-plan.json"
KST = dt.timezone(dt.timedelta(hours=9))
USER_AGENT = (
    "BasicLife-DailyBiblePlan/1.0 "
    "(+https://github.com/Jason5264-creator/Basic-life-in-Christ)"
)
TIMEOUT = 30          # 초
ATTEMPTS = 3          # 네트워크가 잠깐 끊겼을 때 다시 해 보는 횟수

# 대한성서공회 개역개정 표준 책 이름 66권. SU 달력의 책 이름이 이 안에 있는지 확인합니다.
BOOKS = frozenset({
    "창세기", "출애굽기", "레위기", "민수기", "신명기", "여호수아", "사사기", "룻기",
    "사무엘상", "사무엘하", "열왕기상", "열왕기하", "역대상", "역대하", "에스라",
    "느헤미야", "에스더", "욥기", "시편", "잠언", "전도서", "아가", "이사야",
    "예레미야", "예레미야애가", "에스겔", "다니엘", "호세아", "요엘", "아모스",
    "오바댜", "요나", "미가", "나훔", "하박국", "스바냐", "학개", "스가랴", "말라기",
    "마태복음", "마가복음", "누가복음", "요한복음", "사도행전", "로마서",
    "고린도전서", "고린도후서", "갈라디아서", "에베소서", "빌립보서", "골로새서",
    "데살로니가전서", "데살로니가후서", "디모데전서", "디모데후서", "디도서",
    "빌레몬서", "히브리서", "야고보서", "베드로전서", "베드로후서", "요한일서",
    "요한이서", "요한삼서", "유다서", "요한계시록",
})

# 달력에 보이는 본문 범위 모양: "63:15 - 64:12"
RANGE_RE = re.compile(r"^\d+:\d+\s*-\s*\d+:\d+$")
# 달력 위쪽에 붙어 있는 연·월 그림의 alt: alt="YEAR2026", alt="month12"
YEAR_ALT_RE = re.compile(r"^YEAR(\d{4})$")
MONTH_ALT_RE = re.compile(r"^month(\d{1,2})$")


class PlanError(RuntimeError):
    """읽기표를 받거나 해석하지 못했을 때 납니다."""


class CalendarParser(HTMLParser):
    """bibleCalendar.do 의 date_table 에서 날짜 칸(일, div.subj 목록)만 뽑습니다."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.table_depth = 0
        self.in_date_table = False
        self.cell_day: int | None = None
        self.cell_subjs: list[str] | None = None
        self.subj_depth = 0
        self.subj_buf: list[str] = []
        self.cells: list[tuple[int, list[str]]] = []
        self.shown_year: int | None = None
        self.shown_month: int | None = None

    @staticmethod
    def _classes(attrs: dict[str, str | None]) -> list[str]:
        return (attrs.get("class") or "").split()

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        classes = self._classes(a)
        if tag == "img":
            alt = (a.get("alt") or "").strip()
            m = YEAR_ALT_RE.match(alt)
            if m:
                self.shown_year = int(m.group(1))
            m = MONTH_ALT_RE.match(alt)
            if m:
                self.shown_month = int(m.group(1))
            return
        if tag == "table":
            if self.in_date_table:
                self.table_depth += 1
            elif "date_table" in classes:
                self.in_date_table = True
                self.table_depth = 1
            return
        if not self.in_date_table:
            return
        if tag == "td":
            m = re.search(r"fnReturnDay\(\s*(\d+)", a.get("onclick") or "")
            if m:
                self.cell_day = int(m.group(1))
                self.cell_subjs = []
            return
        if tag == "div" and self.cell_subjs is not None and "subj" in classes:
            if self.subj_depth == 0:
                self.subj_buf = []
            self.subj_depth += 1

    def handle_endtag(self, tag):
        if tag == "table" and self.in_date_table:
            self.table_depth -= 1
            if self.table_depth == 0:
                self.in_date_table = False
            return
        if not self.in_date_table:
            return
        if tag == "div" and self.subj_depth:
            self.subj_depth -= 1
            if self.subj_depth == 0 and self.cell_subjs is not None:
                self.cell_subjs.append(self._clean("".join(self.subj_buf)))
            return
        if tag == "td" and self.cell_subjs is not None and self.cell_day is not None:
            self.cells.append((self.cell_day, self.cell_subjs))
            self.cell_day = None
            self.cell_subjs = None

    def handle_data(self, data):
        if self.subj_depth:
            self.subj_buf.append(data)

    @staticmethod
    def _clean(text: str) -> str:
        return re.sub(r"\s+", " ", text.replace("\xa0", " ")).strip()


def parse_calendar(html_text: str, year: int, month: int) -> tuple[dict[str, dict[str, str]], list[int]]:
    """한 달 페이지를 해석합니다.

    돌려주는 값: (날짜별 항목 {YYYY-MM-DD: {book, range, ref}}, 내용이 비어 있는 날 번호 목록)

    페이지 구조가 예상과 다르면 PlanError 를 냅니다.
    아직 게시되지 않은 달은 구조는 그대로이고 내용만 비어 있어 빈 dict 와 날 번호 목록을 돌려줍니다.
    """
    label = f"{year}-{month:02d}"
    parser = CalendarParser()
    parser.feed(html_text)
    parser.close()

    if not parser.cells:
        raise PlanError(
            f"{label}: 달력 표(date_table)나 날짜 칸(fnReturnDay)을 찾지 못했습니다. "
            "SU 페이지 구조가 바뀌었는지 확인해 주세요."
        )

    if parser.shown_year is None or parser.shown_month is None:
        raise PlanError(f"{label}: 페이지에서 달력의 연·월 표시(YEAR#### / month##)를 찾지 못했습니다.")
    if (parser.shown_year, parser.shown_month) != (year, month):
        raise PlanError(
            f"{label}: 요청한 달이 아니라 {parser.shown_year}-{parser.shown_month:02d} 페이지가 왔습니다."
        )

    expected_days = calendar.monthrange(year, month)[1]
    days_seen = [day for day, _ in parser.cells]
    if sorted(days_seen) != list(range(1, expected_days + 1)):
        raise PlanError(
            f"{label}: 날짜 칸이 1~{expected_days}일과 맞지 않습니다 "
            f"(칸 {len(days_seen)}개: {days_seen[:5]}…{days_seen[-3:]}). 페이지 구조가 바뀌었는지 확인해 주세요."
        )

    out: dict[str, dict[str, str]] = {}
    missing: list[int] = []
    book: str | None = None
    for day, subjs in parser.cells:
        if len(subjs) != 2:
            raise PlanError(
                f"{label}-{day:02d}: 책·범위 칸(div.subj)이 2개가 아니라 {len(subjs)}개입니다. "
                "SU 페이지 구조가 바뀌었는지 확인해 주세요."
            )
        book_text, range_text = subjs
        if book_text:
            if book_text not in BOOKS:
                raise PlanError(f"{label}-{day:02d}: 알 수 없는 성경 책 이름 {book_text!r} 입니다.")
            book = book_text
        if not range_text:
            # 아직 게시되지 않은 날 (구조는 그대로, 내용만 빔)
            missing.append(day)
            continue
        if not RANGE_RE.fullmatch(range_text):
            raise PlanError(f"{label}-{day:02d}: 본문 범위 형식이 예상과 다릅니다: {range_text!r}")
        if book is None:
            raise PlanError(f"{label}-{day:02d}: 책 이름이 없고 앞날에서 이어받을 책 이름도 없습니다.")
        rng = re.sub(r"\s*-\s*", " - ", range_text)
        out[f"{year:04d}-{month:02d}-{day:02d}"] = {
            "book": book,
            "range": rng,
            "ref": f"{book} {rng}",
        }
    return out, missing


def fetch_month(year: int, month: int) -> str:
    """SU 달력 페이지를 받아 UTF-8 문자열로 돌려줍니다. (POST year, month)"""
    body = urllib.parse.urlencode({"year": str(year), "month": str(month)}).encode("ascii")
    headers = {
        "User-Agent": USER_AGENT,
        "Content-Type": "application/x-www-form-urlencoded",
        "Accept": "text/html,application/xhtml+xml",
        "Accept-Language": "ko-KR,ko;q=0.9",
        "Referer": BASE_URL,
    }
    last_error: Exception | None = None
    for attempt in range(1, ATTEMPTS + 1):
        try:
            req = urllib.request.Request(BASE_URL, data=body, headers=headers, method="POST")
            with urllib.request.urlopen(req, timeout=TIMEOUT) as res:
                if res.status != 200:
                    raise PlanError(f"HTTP {res.status}")
                raw = res.read()
            return raw.decode("utf-8")
        except Exception as exc:  # 네트워크 오류·시간 초과·HTTP 오류·인코딩 오류
            last_error = exc
            if attempt < ATTEMPTS:
                time.sleep(2 * attempt)
    raise PlanError(f"{year}-{month:02d}: 페이지를 받지 못했습니다: {last_error}")


def load_existing(path: Path) -> tuple[dict | None, str | None]:
    """이미 저장된 읽기표를 읽습니다. 없으면 (None, None)."""
    if not path.exists():
        return None, None
    raw = path.read_text(encoding="utf-8")
    try:
        data = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise PlanError(f"기존 파일 {path.name} 을 읽지 못했습니다(JSON 오류). 손대지 않고 멈춥니다: {exc}") from exc
    if not isinstance(data, dict) or not isinstance(data.get("days"), dict):
        raise PlanError(f"기존 파일 {path.name} 의 형식이 예상과 다릅니다('days' 객체가 없음).")
    return data, raw


def build_data(existing: dict | None, updates: dict[tuple[int, int], dict[str, dict[str, str]]]) -> dict:
    """기존 날짜를 모두 두고, 이번에 받은 달만 통째로 새 내용으로 바꿉니다."""
    days: dict[str, dict[str, str]] = dict((existing or {}).get("days") or {})
    for (year, month), month_days in updates.items():
        prefix = f"{year:04d}-{month:02d}-"
        for old_key in [key for key in days if key.startswith(prefix)]:
            del days[old_key]
        days.update(month_days)
    return {
        "version": 1,
        "source": "성서유니온 매일성경",
        "sourceUrl": BASE_URL,
        "note": (
            "성서유니온 매일성경 QT 읽기표에서 날짜별 본문 범위(책·장·절)만 모은 것입니다. "
            "성경 본문 글과 해설은 담지 않습니다."
        ),
        "days": days,
    }


def write_atomic(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(prefix=path.name + ".", suffix=".tmp", dir=str(path.parent))
    try:
        with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as fh:
            fh.write(text)
        os.chmod(tmp, 0o644)
        os.replace(tmp, path)
    except BaseException:
        try:
            os.unlink(tmp)
        except OSError:
            pass
        raise


def next_month(year: int, month: int) -> tuple[int, int]:
    return (year + 1, 1) if month == 12 else (year, month + 1)


def days_text(days: list[int]) -> str:
    if len(days) <= 5:
        return ", ".join(f"{d}일" for d in days)
    return f"{days[0]}~{days[-1]}일 ({len(days)}일)"


def read_date(value: str) -> dt.date:
    try:
        return dt.date.fromisoformat(value)
    except ValueError as exc:
        raise PlanError(f"--date 형식이 YYYY-MM-DD 가 아닙니다: {value}") from exc


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(
        description="성서유니온 매일성경 QT 읽기표를 받아 data/daily-bible-plan.json 에 저장합니다."
    )
    ap.add_argument(
        "--date", metavar="YYYY-MM-DD",
        help="기준 날짜 (기본: 한국 시간 오늘). 이 달과 다음 달을 받습니다.",
    )
    ap.add_argument("--dry-run", action="store_true", help="파일을 쓰지 않고 결과만 확인합니다.")
    args = ap.parse_args(argv)

    try:
        today = read_date(args.date) if args.date else dt.datetime.now(KST).date()
        months = [(today.year, today.month), next_month(today.year, today.month)]

        updates: dict[tuple[int, int], dict[str, dict[str, str]]] = {}
        for index, (year, month) in enumerate(months):
            label = f"{year}-{month:02d}"
            html_text = fetch_month(year, month)
            month_days, missing = parse_calendar(html_text, year, month)
            if not month_days:
                if index == 0:
                    raise PlanError(f"이번 달({label}) 읽기표가 비어 있습니다.")
                print(f"[안내] 다음 달({label})은 아직 게시되지 않았습니다. 이번 실행에서는 건너뜁니다.")
                continue
            if missing:
                if index == 0:
                    raise PlanError(f"이번 달({label}) 읽기표에 빠진 날이 있습니다: {days_text(missing)}")
                print(
                    f"[안내] 다음 달({label})은 아직 일부만 게시되었습니다 "
                    f"(빠진 날: {days_text(missing)}). 게시된 날짜만 저장합니다."
                )
            updates[(year, month)] = month_days
            print(f"[받기] {label}: {len(month_days)}일 (내용 없는 날 {len(missing)}일)")

        if not updates:
            raise PlanError("받은 자료가 없습니다.")

        existing, existing_raw = load_existing(OUT_PATH)
        data = build_data(existing, updates)
        text = json.dumps(data, ensure_ascii=False, indent=2, sort_keys=True) + "\n"

        try:
            rel = OUT_PATH.relative_to(ROOT).as_posix()
        except ValueError:
            rel = str(OUT_PATH)
        updated = ", ".join(f"{y}-{m:02d}" for (y, m) in updates)
        today_key = today.isoformat()
        if today_key in data["days"]:
            sample_key = today_key
        else:
            sample_key = sorted(key for month_days in updates.values() for key in month_days)[0]
        print(f"[예시] {sample_key} → {data['days'][sample_key]['ref']}")

        if existing_raw == text:
            print(f"[같음] {rel}: 바뀐 내용이 없습니다. 파일을 건드리지 않습니다.")
            return 0

        print(f"[결과] 모두 {len(data['days'])}일치, 이번에 갱신한 달: {updated}")
        if args.dry_run:
            print("[미리보기] --dry-run 이라 파일에 쓰지 않았습니다.")
            return 0

        write_atomic(OUT_PATH, text)
        print(f"[저장] {rel}")
        return 0
    except PlanError as exc:
        print(f"[실패] {exc}", file=sys.stderr)
        print("[실패] data/daily-bible-plan.json 은 바꾸지 않았습니다.", file=sys.stderr)
        return 1


if __name__ == "__main__":
    for _stream in (sys.stdout, sys.stderr):
        if hasattr(_stream, "reconfigure"):
            _stream.reconfigure(encoding="utf-8", errors="replace")
    sys.exit(main())
