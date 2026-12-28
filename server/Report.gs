/** 주간 리포트: 기록에서 숫자를 계산하고, Claude가 쓴 짧은 설명을 붙임 (AI가 안 되면 정해진 문장으로) */
var LV_NAME = ['', '한 문장으로 답하기', '이유 한 마디 붙이기', '두 문장으로 이어 말하기', '경험을 자세히 말하기', '비교하고 예를 들기', '의견에 근거 두 가지 대기', '경험과 생각 엮기', '가정하고 상상하기', '설득하고 토론하기', '자유롭게 토론·발표하기'];
var TAG_NAME = { article: 'a·the 붙이기', plural: '여러 개일 때 -s', tense: '시제', verb: '동사 모양', prep: '전치사', word: '알맞은 낱말', order: '말의 순서', missing: '빠진 말' };
function when_(r) { var m = /_(\d{13})$/.exec(r.key || ''); return m ? +m[1] : Date.parse((r.date || '2026-01-01') + 'T20:00:00+09:00'); }
function avg_(a) { a = a.filter(function (x) { return x != null && !isNaN(x); }); return a.length ? Math.round(a.reduce(function (x, y) { return x + y; }, 0) / a.length * 10) / 10 : null; }
function norm_(s) { return String(s || '').toLowerCase().replace(/’/g, "'").replace(/i'm/g, 'i am').replace(/i'll/g, 'i will').replace(/[^a-z0-9 ]/g, '').split(/\s+/).filter(String).join(' '); }
function sum_(a, f) { return a.reduce(function (x, h) { return x + (f(h) || 0); }, 0); }
function stat_(L) {
  var H = L.map(function (r) { return r.h; });
  var len = function (h) { if (h.chatLen != null) return h.chatLen; if (h.short) return h.avgLen == null ? null : h.avgLen; var fw = h.fluWords || [], n = (h.ownUtter || 0) - fw.length; return n > 0 ? Math.round(((h.own || 0) - sum_(fw, Number)) / n * 10) / 10 : null; };
  return { n: H.filter(function (h) { return !h.short; }).length, short: H.filter(function (h) { return h.short; }).length, recOk: sum_(H, function (h) { return (h.speed || {}).ok; }), recN: sum_(H, function (h) { return (h.speed || {}).n; }), used: sum_(H, function (h) { return h.used; }), min: sum_(H, function (h) { return h.mins; }), words: sum_(H, function (h) { return (h.own || 0) + (h.rep || 0); }),
    len: avg_(H.map(len)), ok: avg_(H.map(function (h) { return h.okPct; })), wpm: avg_(H.map(function (h) { return h.flu && h.flu.length ? Math.max.apply(null, h.flu) : null; })) };
}
function facts_(recs, st, last, now) {
  var DAY = 864e5, since = last ? Math.min(last, now - 7 * DAY) : null, copy = recs.map(function (r) { r = JSON.parse(JSON.stringify(r)); if (r.quick && !r.h) r.h = Object.assign({}, r.quick, { theme: '10분 수업: ' + (r.quick.theme || ''), short: 1, flu: r.quick.flu || [] }); return r; });
  var A = copy.filter(function (r) { return r.h; }).sort(function (a, b) { return when_(a) - when_(b); }), W = A.filter(function (r) { return since == null || when_(r) > since; }), P = since == null ? [] : A.filter(function (r) { return when_(r) > since - 7 * DAY && when_(r) <= since; });
  var notes = [], tags = {}; W.forEach(function (r) { (r.notes || []).forEach(function (n) { if (n.better && norm_(n.said) !== norm_(n.better)) { notes.push(n); var t = TAG_NAME[n.tag || '']; if (t) tags[t] = (tags[t] || 0) + 1; } }); });
  var md = function (t) { var k = kst_(new Date(t)); return +k.slice(5, 7) + '월 ' + +k.slice(8, 10) + '일'; }, ad = st.adapt || {}, lib = st.lib || {}, libW = Object.keys(lib).filter(function (k) { return since == null || (lib[k].at || 0) > since; });
  return { period: md(since || (A.length ? when_(A[0]) : now)) + ' ~ ' + md(now), first: since == null, week: stat_(W), prev: stat_(P), total: stat_(A), level: ad.lv || 3, gauge: Math.max(0, ad.pt || 0), levelName: LV_NAME[ad.lv || 3], last: st.lastDone || null, stories: libW.length, storiesAll: Object.keys(lib).length,
    levelMoves: (st.adaptLog || []).filter(function (x) { return /→/.test(x.change || '') && (since == null || (x.at || 0) > since); }).map(function (x) { return x.change; }),
    lessons: W.map(function (r) { var k = kst_(new Date(when_(r))), h = r.h; return { date: +k.slice(5, 7) + '/' + +k.slice(8, 10) + '(' + '일월화수목금토'.charAt(new Date(k.slice(0, 10) + 'T00:00:00Z').getUTCDay()) + ')', no: r.lessonNo, topic: h.theme || '', min: h.mins, words: (h.own || 0) + (h.rep || 0), score: h.score == null ? null : h.score, quiz: h.quiz || '' }; }),
    again: W.filter(function (r) { return r.h.again; }).map(function (r) { return { no: r.h.again.no, then: r.h.again.wpm0, now: r.h.again.wpm }; }), retell: W.filter(function (r) { return r.h.retell; }).map(function (r) { return { words: r.h.retell.words, keywords: r.h.retell.hit + '/' + r.h.retell.n }; }),
    errors: tags, sentences: notes.slice(-24).map(function (n) { return { said: n.said, better: n.better }; }), coach: W.map(function (r) { return r.h.coach; }).filter(Boolean).slice(-7), tests: copy.filter(function (r) { return r.test && (since == null || when_(r) > since); }).map(function (r) { return { total: r.test.total, cefr: r.test.cefr || '', date: r.test.date }; }) };
}
function notesFor_(F) {
  var any = F.week.n + F.week.short, d = { summary: any ? '이번 기간에 ' + (F.week.n ? '수업 ' + F.week.n + '번' : '') + (F.week.n && F.week.short ? ', ' : '') + (F.week.short ? '10분 수업 ' + F.week.short + '번' : '') + '을 마쳤고 영어로 ' + F.week.words + '단어를 말했습니다.' : '이번 기간에는 마친 수업이 없습니다. 10분 수업부터 다시 시작하면 부담이 적습니다.',
    good: any ? ['영어로 ' + F.week.words + '단어를 직접 말했습니다.'] : [], work: Object.keys(F.errors).sort(function (a, b) { return F.errors[b] - F.errors[a]; }).slice(0, 2).map(function (t) { return t + ': 이번 기간에 ' + F.errors[t] + '번 고쳤습니다.'; }), best: null,
    home: ['오늘 배운 표현 하나를 들려 달라고 해 보세요.', '틀려도 끝까지 들은 뒤, 뜻이 통했다고 먼저 말해 주세요.'], ask: [{ en: 'What did you talk about today?', ko: '오늘은 무슨 이야기를 했어?' }, { en: 'What was the most fun part?', ko: '뭐가 제일 재미있었어?' }] };
  try {
    var r = ai_({ kind: 'report', p: 'Write the comments of a weekly English-learning report for the parents of Mina (6th grade, Korean). Korean, 합니다체, plain and specific, no exaggeration, no praise without evidence. Use ONLY these facts, never invent numbers or events. Compare with the previous period only if its numbers exist. If there were no lessons, say so kindly without blame and suggest one small restart.\nFACTS: ' + JSON.stringify(F) + '\nReturn ONLY JSON: {"summary":"2~3문장 요약","good":["잘한 점 2~3개, 근거 포함"],"work":["보완할 점 1~2개, 예문 포함"],"best":{"en":"the best sentence Mina really said, taken from sentences.said or better","ko":"뜻"} or null,"home":["집에서 5분 안에 할 일 2개"],"ask":[{"en":"easy question parents can ask in English","ko":"뜻"},{"en":"","ko":""},{"en":"","ko":""}]}' });
    var j = r.text && JSON.parse(r.text.slice(r.text.indexOf('{'), r.text.lastIndexOf('}') + 1)); if (j && j.summary && Array.isArray(j.good) && Array.isArray(j.work) && Array.isArray(j.home) && Array.isArray(j.ask)) return j;
  } catch (e) { }
  return d;
}
function report_(recs, st, last, now, test) {
  var F = facts_(recs, st, last, now), N = notesFor_(F), w = F.week, p = F.prev, o = [], e = esc_;
  var box = 'style="background:#f3f7ef;border-radius:12px;padding:14px 16px;margin:0 0 16px"', td = 'padding:7px 0;border-bottom:1px solid #e3eadc', h2 = function (t) { return '<h2 style="font-size:17px;margin:24px 0 8px;color:#1f5c36">' + t + '</h2>'; }, ul = function (a) { return '<ul style="margin:0;padding-left:20px">' + a.map(function (x) { return '<li style="margin:0 0 6px">' + e(x) + '</li>'; }).join('') + '</ul>'; };
  var tr = function (a, b) { return '<tr><td style="' + td + '">' + a + '</td><td style="' + td + ';text-align:right"><b>' + b + '</b></td></tr>'; }, dv = function (k, u) { return w[k] + u + (p[k] != null ? ' <span style="color:#777;font-size:13px">(지난번 ' + p[k] + u + ')</span>' : ''); };
  o.push('<h1 style="font-size:21px;margin:0 0 2px">민아 영어회화 주간 리포트</h1><p style="margin:0 0 16px;color:#666">' + F.period + '</p><div ' + box + '>' + e(N.summary) + '</div>');
  if (w.n + w.short) {
    o.push(h2('한눈에 보기') + '<table style="width:100%;border-collapse:collapse">' + tr('수업', [w.n ? w.n + '번' : '', w.short ? '10분 수업 ' + w.short + '번' : ''].filter(String).join(' + ') + ' · ' + w.min + '분') + tr('영어로 말한 단어', String(w.words).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '개') + tr('말하기 레벨', F.level + ' / 10 · ' + F.levelName + ' (게이지 ' + F.gauge + '%)')
      + [['한 번에 말한 길이', 'len', '단어'], ['고칠 것 없이 말한 비율', 'ok', '%'], ['길게 말하기 속도', 'wpm', '단어/분']].filter(function (x) { return w[x[1]] != null; }).map(function (x) { return tr(x[0], dv(x[1], x[2])); }).join('')
      + (w.recN ? tr('뜻만 보고 바로 떠올린 표현', w.recOk + '/' + w.recN + '개') : '') + (w.used ? tr('배운 표현을 스스로 쓴 횟수', w.used + '번') : '') + (F.stories ? tr('이야기 듣기방', F.stories + '편 들음') : '') + F.again.slice(-2).map(function (x) { return tr('레슨 ' + x.no + ' 이야기 다시 말하기', x.then + ' → ' + x.now + '단어/분'); }).join('') + '</table>');
    if (F.levelMoves.length) o.push('<p style="margin:8px 0 0">레벨 변화: ' + e(F.levelMoves.join(', ')) + '</p>');
    o.push(h2('날짜별 수업') + '<table style="width:100%;border-collapse:collapse;font-size:15px">' + F.lessons.map(function (x) { return '<tr><td style="width:76px;padding:7px 8px 7px 0;border-bottom:1px solid #e3eadc;white-space:nowrap;vertical-align:top">' + x.date + '</td><td style="' + td + '">' + e(x.topic) + '<br><span style="color:#777;font-size:13px">' + x.min + '분 · ' + x.words + '단어' + (x.quiz ? ' · 듣기 퀴즈 ' + e(x.quiz) : '') + (x.score != null ? ' · ' + x.score + '점' : '') + '</span></td></tr>'; }).join('') + '</table>');
    if (N.best && N.best.en) o.push(h2('이번 주 민아의 문장') + '<div ' + box + '><b style="font-size:17px">' + e(N.best.en) + '</b><br><span style="color:#555">' + e(N.best.ko) + '</span></div>');
    if (N.good.length) o.push(h2('잘한 점') + ul(N.good)); if (N.work.length) o.push(h2('보완할 점') + ul(N.work));
    F.tests.slice(-1).forEach(function (t) { o.push(h2('말하기 레벨 테스트') + '<p style="margin:0">' + e(t.date) + ' · <b>' + t.total + '점</b> ' + e(t.cefr) + '</p>'); });
  } else o.push('<p>마지막 수업은 ' + e(F.last || '-') + '이고, 지금까지 ' + (F.total.n + F.total.short) + '번 수업에서 ' + F.total.words + '단어를 말했습니다. 말하기 레벨은 ' + F.level + ' / 10 (' + F.levelName + ')입니다.</p>' + (F.stories ? '<p>이야기 듣기방에서는 ' + F.stories + '편을 들었습니다.</p>' : ''));
  o.push(h2('집에서 5분') + ul(N.home) + h2('영어로 물어보세요') + ul(N.ask.filter(function (x) { return x && x.en; }).map(function (x) { return x.en + '  (' + x.ko + ')'; })));
  o.push('<p style="margin:26px 0 0;padding-top:12px;border-top:1px solid #e3eadc;color:#777;font-size:13px">민아의 매일 영어회화 기록으로 자동 작성했습니다. 점수와 레벨은 참고용입니다. 자세한 기록은 프로그램의 부모님 화면에서 볼 수 있습니다.</p>');
  return { subject: (test ? '[확인용] ' : '') + '민아 영어회화 주간 리포트 (' + F.period + ')', html: o.join(''), facts: F };
}
