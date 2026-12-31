// 두 앱의 공통 계산 함수. DOM과 사용자 저장소에 접근하지 않는다.
const BLCommon = (() => {
  'use strict';

  // ISO UTC로 변환하면 현지 자정 전후에 읽기 날짜가 바뀔 수 있다.
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('-');
  const today = () => ymd(new Date());

  function reviewDate(offset) {
    const day = new Date();
    day.setDate(day.getDate() + (offset || 0));
    return ymd(day);
  }

  function daysFromToday(date) {
    const midnight = value => new Date(value + 'T00:00');
    return Math.round((midnight(date) - midnight(reviewDate(0))) / 86400000);
  }

  // 각 호출부의 기존 따옴표 처리와 null 표시를 그대로 유지한다.
  const text = value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const quoted = value => text(value).replace(/"/g, '&quot;');
  const bibleText = value => quoted(value ?? '');
  const noteText = value => bibleText(value).replace(/'/g, '&#39;');

  // 공백으로 나눈 원래 단어의 위치를 보존해 결과 화면에 색을 표시한다.
  const numbers = {zero:'0', one:'1', two:'2', three:'3', four:'4', five:'5', six:'6',
    seven:'7', eight:'8', nine:'9', ten:'10', eleven:'11', twelve:'12'};

  function characters(sentence) {
    const words = sentence.split(/\s+/).filter(Boolean);
    const chars = [];
    words.forEach((word, index) => {
      const lower = word.toLowerCase().replace(/[’']/g, '');
      const token = numbers[lower.replace(/[^a-z]/g, '')] || lower;
      for (const ch of token.replace(/[^0-9a-z가-힣ㄱ-ㆎ]/g, '')) chars.push([ch, index]);
    });
    return {words, chars: chars.slice(0, 800)};
  }

  function counts(side, matched) {
    const totals = side.words.map(() => [0, 0]);
    side.chars.forEach(([, index], i) => {
      totals[index][0] += matched[i];
      totals[index][1]++;
    });
    return totals;
  }

  function compareSpeech(target, heard) {
    const left = characters(target), right = characters(heard);
    const a = left.chars, b = right.chars;
    const n = a.length, m = b.length;
    // 최장 공통 부분 수열. 동점일 때 원문부터 건너뛰는 기존 규칙을 유지한다.
    const lengths = Array.from({length:n + 1}, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        lengths[i][j] = a[i][0] === b[j][0]
          ? lengths[i + 1][j + 1] + 1
          : Math.max(lengths[i + 1][j], lengths[i][j + 1]);
      }
    }
    const ma = new Uint8Array(n), mb = new Uint8Array(m);
    let i = 0, j = 0;
    while (i < n && j < m) {
      if (a[i][0] === b[j][0]) {
        ma[i++] = 1;
        mb[j++] = 1;
      } else if (lengths[i + 1][j] >= lengths[i][j + 1]) i++;
      else j++;
    }
    const tw = counts(left, ma).map(([good, total], k) =>
      [left.words[k], !total || good / total >= .8 ? 'ok' : good / total >= .4 ? 'pt' : 'no']);
    const hw = counts(right, mb).map(([good, total], k) =>
      [right.words[k], total && good / total < .5 ? 'x' : '']);
    return {
      tw, hw,
      sc: n ? Math.round(100 * lengths[0][0] / n) : 0,
      nm: tw.filter(([, status]) => status === 'no').length,
      np: tw.filter(([, status]) => status === 'pt').length
    };
  }

  return Object.freeze({pad, ymd, today, reviewDate, daysFromToday,
    text, quoted, bibleText, noteText, compareSpeech});
})();
