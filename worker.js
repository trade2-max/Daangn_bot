const DEFAULT_TOKEN = "9021428517:AAFPCWpFQSvsMrq1ok8LpFKWeQyPNAhlfUk";
const ADMIN_CHAT_ID = "9265416578";
const DEFAULT_KEYWORDS = [];
const EXCLUDE = ["삽니다", "매입", "구해요", "교환", "끌올", "끌어올리기", "끌어올림"];
const MAX_AGE_MINUTES = 15;

const WHITELIST_BRANDS = [
  "샤넬", "에르메스", "루이비통", "디올", "구찌", "프라다", "발렌시아가", "생로랑", "입생로랑", "셀린느",
  "보테가", "고야드", "버버리", "펜디", "로에베", "미우미우", "톰브라운", "몽클레어", "스톤아일랜드",
  "아미", "메종키츠네", "마르지엘라", "우영미", "준지", "까르띠에", "반클리프", "티파니", "불가리",
  "부쉐론", "쇼메", "프레드", "크롬하츠", "롤렉스", "로렉스", "오메가", "태그호이어", "브라이틀링",
  "iwc", "예거", "파텍필립", "오데마피게", "바쉐론", "튜더", "론진", "티쏘", "해밀턴", "세이코",
  "지샥", "카시오", "시계", "아이폰", "아이패드", "맥북", "애플워치", "에어팟", "아이맥", "맥미니",
  "갤럭시", "갤럭시탭", "갤럭시워치", "갤럭시버즈", "버즈", "플립", "폴드", "울트라", "노트북",
  "그램", "레노버", "아수스", "에이수스", "msi", "태블릿", "모니터", "그래픽카드", "글카",
  "플레이스테이션", "플스", "닌텐도", "스위치", "스팀덱", "엑스박스", "소니", "보스", "뱅앤올룹슨",
  "마샬", "젠하이저", "다이슨", "카메라", "캐논", "니콘", "후지필름", "라이카", "노스페이스",
  "아크테릭스", "파타고니아", "나이키", "아디다스", "뉴발란스", "아식스", "살로몬", "조던"
];

const BLOCKED_KEYWORDS = [
  "시발", "씨발", "병신", "존나", "개새끼", "미친", "지랄", "닥쳐", "꺼져", "바보", "멍청이", "쓰레기",
  "응응", "네네", "아니", "하하", "호호", "히히", "헤헤", "크크", "키키", "엉엉", "흑흑", "안녕", "하이",
  "바이", "테스트", "실험", "사람", "남자", "여자", "아기", "친구", "애인", "엄마", "아빠", "할머니", "할아버지",
  "카리나", "윈터", "장원영", "안유진", "제니", "지수", "로제", "리사", "아이유", "뉴진스", "에스파", "아이브",
  "르세라핌", "방탄", "bts", "세븐틴", "임영웅", "연예인", "아이돌", "가수", "배우", "강아지", "고양이",
  "반려", "애완", "동물", "분양", "사료", "간식", "햄스터", "앵무새", "물고기", "거북이", "유모차", "카시트",
  "기저귀", "분유", "장난감", "인형", "화분", "식물", "음식", "과일", "반찬", "김치", "쌀", "침대", "소파",
  "식탁", "옷장", "이불", "커튼"
];

const TG_BASE = "https://telegram.org";
const DG_URL = "https://daangn.com";
const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
  "Accept-Language": "ko-KR,ko;q=0.9"
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function loadData(env) {
  let raw = null;
  if (env.BOT_KV) {
    const str = await env.BOT_KV.get("bot_data");
    if (str) {
      try {
        raw = JSON.parse(str);
      } catch (e) {}
    }
  } else if (globalThis.__MEM_DATA__) {
    raw = globalThis.__MEM_DATA__;
  }

  const loadedUsers = {};
  if (raw && raw.users) {
    for (const [cid, d] of Object.entries(raw.users)) {
      loadedUsers[cid] = {
        keywords: Array.isArray(d.keywords) ? d.keywords : [],
        sent_links: new Set(Array.isArray(d.sent_links) ? d.sent_links : [])
      };
    }
  }
  if (!loadedUsers[ADMIN_CHAT_ID]) {
    loadedUsers[ADMIN_CHAT_ID] = {
      keywords: [...DEFAULT_KEYWORDS],
      sent_links: new Set()
    };
  }
  const globalKnown = new Set(raw && Array.isArray(raw.global_known_links) ? raw.global_known_links : []);
  return { users: loadedUsers, global_known_links: globalKnown };
}

async function saveData(env, state) {
  const usersObj = {};
  for (const [cid, d] of Object.entries(state.users)) {
    usersObj[cid] = {
      keywords: d.keywords,
      sent_links: Array.from(d.sent_links).slice(-3000)
    };
  }
  const serializable = {
    users: usersObj,
    global_known_links: Array.from(state.global_known_links).slice(-5000)
  };
  if (env.BOT_KV) {
    await env.BOT_KV.put("bot_data", JSON.stringify(serializable));
  } else {
    globalThis.__MEM_DATA__ = serializable;
  }
}

function getUser(state, chatId) {
  let created = false;
  if (!state.users[chatId]) {
    state.users[chatId] = {
      keywords: [],
      sent_links: new Set(state.global_known_links)
    };
    created = true;
  }
  return { user: state.users[chatId], created };
}

async function sendTg(token, chatId, msg) {
  try {
    await fetch(`${TG_BASE}${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: msg, disable_web_page_preview: true })
    });
  } catch (e) {}
}

function isValidKeyword(kw) {
  const kwL = kw.toLowerCase().trim();
  if (kwL.length < 2) return [false, "2글자 이상 입력해 주세요."];
  if (/[ㄱ-ㅎㅏ-ㅣ]/.test(kwL)) return [false, "초성이나 모음은 등록 불가합니다."];
  if (!/^[가-힣a-zA-Z0-9\s]+$/.test(kwL) || !/[가-힣a-zA-Z]/.test(kwL)) {
    return [false, "특수문자나 숫자만으로는 등록 불가합니다."];
  }
  const noSpace = kwL.replace(/\s+/g, "");
  if (new Set(noSpace).size === 1) {
    return [false, `'${kw}'처럼 반복되는 단어는 등록 불가합니다.`];
  }
  if (BLOCKED_KEYWORDS.some((b) => kwL.includes(b))) {
    return [false, `'${kw}'은(는) 등록 금지 단어입니다.`];
  }
  return [true, ""];
}
function stripTags(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

async function checkStrictNewPost(link) {
  try {
    await sleep(600);
    const r = await fetch(link, { headers: HEADERS });
    if (r.status !== 200) return false;
    const html = await r.text();

    const mainMatch = html.match(/<main[\s\S]*?<\/main>/i);
    const mainTxt = stripTags(mainMatch ? mainMatch[0] : html).slice(0, 600);

    if (mainTxt.includes("끌올") || mainTxt.includes("끌어올리")) return false;
    if (["시간 전", "일 전", "달 전", "년 전", "주 전"].some((old) => mainTxt.includes(old))) {
      return false;
    }

    const cMatch = html.match(/"createdAt"\s*:\s*"(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[^"]*)"/);
    const bMatch = html.match(/"boostedAt"\s*:\s*"(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[^"]*)"/);

    if (cMatch) {
      const cMs = Date.parse(cMatch[1]);
      if (!Number.isNaN(cMs)) {
        if ((Date.now() - cMs) / 60000.0 > MAX_AGE_MINUTES) return false;
        if (bMatch) {
          const bMs = Date.parse(bMatch[1]);
          if (!Number.isNaN(bMs) && Math.abs((bMs - cMs) / 1000.0) > 60) return false;
        }
        return true;
      }
    }

    if (mainTxt.includes("방금") || mainTxt.includes("초 전")) return true;
    const m = mainTxt.match(/(\d+)\s*분\s*전/);
    return Boolean(m && parseInt(m[1], 10) <= MAX_AGE_MINUTES);
  } catch (e) {
    return false;
  }
}

async function fetchUrl(url, kw) {
  const out = [];
  const seenInPage = new Set();
  try {
    const r = await fetch(url, { headers: HEADERS });
    if (r.status !== 200) return out;
    const html = await r.text();

    const anchorRegex = /<a\b[^>]*href=["']([^"']*\/kr\/buy-sell\/[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let match;
    while ((match = anchorRegex.exec(html)) !== null) {
      const rawHref = match[1];
      const innerHtml = match[2];

      let pathname = rawHref;
      try {
        pathname = new URL(rawHref, DG_URL).pathname;
      } catch (e) {}

      const parts = pathname.replace(/\/+$/, "").split("/").filter(Boolean);
      if (parts.length < 3 || parts[0] !== "kr" || parts[1] !== "buy-sell") continue;

      const txt = innerHtml
        .replace(/<[^>]+>/g, "|")
        .split("|")
        .map((s) => s.trim())
        .filter(Boolean)
        .join(" | ");

      const cleanTxt = txt.replace(/\s+/g, "").toLowerCase();
      const kwClean = kw.replace(/\s+/g, "").toLowerCase();

      if (txt && cleanTxt.includes(kwClean) && !EXCLUDE.some((e) => cleanTxt.includes(e))) {
        const fullLink = `${DG_URL}/${parts.join("/")}/`;
        if (!seenInPage.has(fullLink)) {
          seenInPage.add(fullLink);
          out.push([fullLink, txt]);
        }
      }
    }
  } catch (e) {}
  return out;
}
async function scanNationwide(token, state, kw, targetChatIds = null, isInit = false) {
  const qKw = encodeURIComponent(kw);
  const allItems = await fetchUrl(
    `${DG_URL}/kr/buy-sell/?only_on_sale=true&search=${qKw}&sort=created_at`,
    kw
  );
  let newCount = 0;
  let changed = false;

  for (const [link, txt] of allItems) {
    if (!state.global_known_links.has(link)) {
      state.global_known_links.add(link);
      changed = true;
    }

    if (isInit) {
      if (targetChatIds) {
        for (const cid of targetChatIds) {
          if (state.users[cid] && !state.users[cid].sent_links.has(link)) {
            state.users[cid].sent_links.add(link);
            changed = true;
          }
        }
      }
      continue;
    }

    const receivers = [];
    for (const cid of targetChatIds || []) {
      if (
        state.users[cid] &&
        state.users[cid].keywords.includes(kw) &&
        !state.users[cid].sent_links.has(link)
      ) {
        state.users[cid].sent_links.add(link);
        receivers.push(cid);
        changed = true;
      }
    }

    if (receivers.length > 0) {
      if (await checkStrictNewPost(link)) {
        newCount += 1;
        const msg = `🚨 [전국 순수 신규 매물]\n🔎 키워드: ${kw}\n📦 정보: ${txt}\n🔗 링크: ${link}`;
        for (const cid of receivers) {
          await sendTg(token, cid, msg);
        }
      }
    }
  }

  return { total: allItems.length, newCount, changed };
}

async function handleTelegramUpdate(token, state, update) {
  const item = update.message;
  if (!item) return false;

  const chatId = String(item.chat?.id || "");
  if (!chatId) return false;

  const { user: uData, created } = getUser(state, chatId);
  let stateChanged = created;

  const txt = (item.text || "").trim();
  if (!txt) return stateChanged;

  if (txt === "/start" || txt === "도움말") {
    await sendTg(
      token,
      chatId,
      "명령어: 단어입력(추가), 목록, 삭제 단어, 초기화\n(여러 개 추가 시 쉼표로 구분: 예) 아이폰, 맥북)"
    );
  } else if (txt === "목록") {
    const kws = [...uData.keywords];
    await sendTg(token, chatId, `현재 감시 키워드: ${kws.length ? kws.join(", ") : "없음"}`);
  } else if (txt === "초기화") {
    uData.keywords = [];
    stateChanged = true;
    await sendTg(token, chatId, "키워드 초기화 완료!");
  } else if (txt.startsWith("삭제 ")) {
    const target = txt.slice(3).trim();
    const idx = uData.keywords.indexOf(target);
    if (idx !== -1) {
      uData.keywords.splice(idx, 1);
      stateChanged = true;
      const kws = [...uData.keywords];
      await sendTg(token, chatId, `'${target}' 삭제 완료\n현재 목록: ${kws.length ? kws.join(", ") : "없음"}`);
    } else {
      await sendTg(token, chatId, `'${target}' 키워드는 목록에 없습니다.`);
    }
  } else {
    const added = [];
    const rejected = [];
    const candidates = txt.split(",").map((x) => x.trim()).filter(Boolean);

    for (const k of candidates) {
      if (uData.keywords.includes(k)) continue;
      const [valid, reason] = isValidKeyword(k);
      if (valid) {
        const res = await scanNationwide(token, state, k, [chatId], true);
        if (res.changed) stateChanged = true;
        uData.keywords.push(k);
        added.push(k);
        stateChanged = true;
      } else {
        rejected.push(reason);
      }
    }

    const parts = [];
    if (added.length > 0) {
      const kws = [...uData.keywords];
      parts.push(`✅ 감시 시작: ${added.join(", ")}\n전체 목록: ${kws.join(", ")}`);
    }
    if (rejected.length > 0) {
      parts.push(`❌ 등록 불가:\n${rejected.join("\n")}`);
    }
    if (added.length === 0 && rejected.length === 0) {
      const kws = [...uData.keywords];
      parts.push(`이미 등록된 키워드입니다: ${kws.join(", ")}`);
    }
    await sendTg(token, chatId, parts.join("\n\n"));
  }

  return stateChanged;
}
async function runScheduledScan(token, state) {
  const kwMap = {};
  for (const [cid, data] of Object.entries(state.users)) {
    for (const k of data.keywords) {
      if (!kwMap[k]) kwMap[k] = [];
      kwMap[k].push(cid);
    }
  }

  const entries = Object.entries(kwMap);
  if (entries.length === 0) return false;

  let anyChanged = false;
  for (const [k, targetCids] of entries) {
    const res = await scanNationwide(token, state, k, targetCids, false);
    if (res.changed) anyChanged = true;
    await sleep(1000);
  }
  return anyChanged;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const token = env.TOKEN || DEFAULT_TOKEN;

    if (url.pathname === "/setup") {
      const webhookUrl = `${url.origin}/webhook`;
      const res = await fetch(`${TG_BASE}${token}/setWebhook`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: webhookUrl })
      });
      return new Response(await res.text(), {
        headers: { "Content-Type": "application/json;charset=UTF-8" }
      });
    }

    if (url.pathname === "/run") {
      const state = await loadData(env);
      const changed = await runScheduledScan(token, state);
      if (changed) await saveData(env, state);
      return new Response("OK - Manual Scan Done");
    }

    if (url.pathname === "/webhook" && request.method === "POST") {
      try {
        const update = await request.json();
        const state = await loadData(env);
        const changed = await handleTelegramUpdate(token, state, update);
        if (changed) await saveData(env, state);
      } catch (e) {}
      return new Response("OK");
    }

    return new Response("Bot Worker Running", {
      headers: { "Content-Type": "text/plain;charset=UTF-8" }
    });
  },

  async scheduled(event, env, ctx) {
    const token = env.TOKEN || DEFAULT_TOKEN;
    const state = await loadData(env);
    const changed = await runScheduledScan(token, state);
    if (changed) await saveData(env, state);
  }
};
