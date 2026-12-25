/**
 * Netlify Edge Function: orgshare                                    ★ 2026-12-24
 * 역할: 단체 전용 주소(jarvia.co.kr/excel · /excel/leaders 등)를 카톡 등이 미리보기로 읽을 때
 *       자비아 소개 카드 대신 그 회사 이름·그림이 나가도록 제목·설명·그림을 바꿔 준다.
 *   · 회사 이름(서비스명)은 아래 NAMES, 없으면 서버 orgBrand 에서 읽음(로그인 전 화면에 보이는 것과 같은 값) · 읽기 전용
 *   · 그림: 사이트 맨 위 /{단체코드}_member.jpg · _leader.jpg — 회사 전용 그림이 없으면 default_*.jpg
 *   · 미리보기 수집기(카톡 스크랩 등)에게만 바꿔 준다 — 사람이 열 때는 아무것도 하지 않고 원본 그대로(지연 없음)
 *   · 새 단체를 열 때: 그림 두 장을 넣고 아래 NAMES 에 단체 코드와 서비스명을 더한다
 * 배포: netlify.toml [[edge_functions]] path="/excel" 등 function="orgshare"
 */
const BRAND_URL = "https://asia-northeast3-jarvia-platform.cloudfunctions.net/orgBrand";
const SITE = "https://jarvia.co.kr";
const VER = "20261225e";
/* 이름을 미리 적어 둔 단체 — 서버가 잠들어 있어 대답이 늦어도 이름이 빠지지 않게 바로 쓴다(서비스명을 바꾸면 여기도 고칠 것). 그림도 이 단체만 전용 그림 */
const NAMES = { excel: "엑셀세일즈파트너", jvtest: "자비아 시험" };
const BOT_RE = /kakaotalk-scrap|kakaostory|facebookexternalhit|facebot|twitterbot|slackbot|discordbot|telegrambot|linkedinbot|whatsapp|line\/|naver|yeti|daum|bot|crawler|spider|scrap|preview/i;

export default async function handler(request, context) {
  const seg = new URL(request.url).pathname.split("/").filter(Boolean);
  const org = (seg[0] || "").toLowerCase(), leader = seg[1] === "leaders";
  if (!BOT_RE.test(request.headers.get("user-agent") || "") || !/^[a-z0-9][a-z0-9-]{1,29}$/.test(org)) return context.next();

  const base = org.replace(/-demo$/, "");
  const known = Object.prototype.hasOwnProperty.call(NAMES, base);
  let name = known ? NAMES[base] : "";
  if (!known) try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 3000);
    const res = await fetch(BRAND_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data: { org } }), signal: ctl.signal });
    if (res.ok) { const r = (await res.json()).result; if (r && r.success) name = r.svcName || r.name || ""; }
    clearTimeout(timer);
  } catch (_e) { /* 이름을 못 읽어도 자비아 소개 카드는 나가지 않게 아래로 계속 */ }

  const response = await context.next();
  if (!/text\/html/.test(response.headers.get("content-type") || "")) return response;
  const kind = leader ? "관리 화면 로그인" : "전용 로그인";
  const title = name ? `${name} — ${kind}` : `회사 ${kind}`;
  const desc = leader ? "관리자와 리더가 조직 현황을 보는 화면입니다." : "소속된 모든 분이 로그인하고 가입하는 화면입니다.";
  const img = `${SITE}/${known ? base : "default"}_${leader ? "leader" : "member"}.jpg?v=${VER}`;
  const tags = `<title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:image" content="${esc(img)}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:url" content="${SITE}/${esc(org)}${leader ? "/leaders" : ""}">
`;
  /* 화면은 원본 그대로 두고 머리말의 소개 정보만 바꿈 — 네이버 앱처럼 수집기와 이름이 비슷한 브라우저로 사람이 열어도 화면이 정상으로 뜬다 */
  const html = await response.text();
  const at = html.search(/<\/head>/i);
  if (at < 0) return new Response(html, { status: response.status, headers: { "content-type": "text/html; charset=UTF-8" } });
  const head = html.slice(0, at).replace(/<title>[^<]*<\/title>/i, "").replace(/[ \t]*<meta\s+(?:name="description"|name="twitter:[^"]*"|property="og:[^"]*")[^>]*>\r?\n?/gi, "")
    .replace(/<meta charset="[^"]*"\s*\/?>/i, (m) => m + "\n  " + tags);
  return new Response(head + html.slice(at), {
    status: response.status, headers: { "content-type": "text/html; charset=UTF-8", "cache-control": "no-cache, no-store, must-revalidate" },
  });
}

function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
