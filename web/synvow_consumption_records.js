/**
 * SynVow 消费记录对话框
 */
import { $el, getToken, injectStyle, authedGet, fmtTime, paginationCss } from "./dom.js";
import { showLoginDialog } from "./synvow_login.js";

let recordsDialog = null;
let currentPage = 1;

// 消费记录资源 URL 提取：按 model_name 分类（音/视/图）优先取对应字段。
const isHttpUrl = (v) => typeof v === "string" && /^https?:\/\//i.test(v);
const dedupe = (urls) => [...new Set(urls)];

function pushHttpUrls(target, v) {
    if (isHttpUrl(v)) target.push(v);
    else if (Array.isArray(v)) v.forEach(x => pushHttpUrls(target, x));
}

function parseConsumptionSource(value) {
    if (value == null) return null;
    if (typeof value === "string") {
        if (isHttpUrl(value)) return value;
        try { return JSON.parse(value); } catch { return null; }
    }
    return value;
}

function recordModelLabel(item) {
    return [item?.model_name, item?.custom_name].filter(Boolean).join(" ");
}

/** 按 model_name / custom_name 推断资源类型（仅作兜底；打开时优先后缀 / mime） */
function consumptionResourceKind(modelName) {
    const m = (modelName ?? "").toLowerCase();
    if (/suno|doubao-seed-audio|seed-audio/.test(m)) return "audio";
    if (/seedance|sd2|minimax|grok|omni[-_]?flash|veo|wan|happywan|muse-video|youtube|bilibili|douyin|jiexi|视频号|海螺/.test(m)) return "video";
    return "image";
}

function mediaKindFromMime(mime) {
    const m = String(mime || "").toLowerCase();
    if (m.startsWith("image/")) return "image";
    if (m.startsWith("video/")) return "video";
    if (m.startsWith("audio/")) return "audio";
    return null;
}

/** 图像类：图像字段优先，避免误取 videos */
function extractImageUrls(d) {
    if (!d) return [];
    if (isHttpUrl(d)) return [d];
    if (Array.isArray(d)) {
        const urls = [];
        for (const item of d) {
            if (item && typeof item === "object" && "url" in item) pushHttpUrls(urls, item.url);
            else urls.push(...extractImageUrls(item));
        }
        if (urls.length) return dedupe(urls);
    }
    if (typeof d !== "object" || d === null) return [];
    if (Array.isArray(d.results)) {
        const urls = [];
        for (const item of d.results) if (item && typeof item === "object") pushHttpUrls(urls, item.url);
        if (urls.length) return dedupe(urls);
    }
    const images = d.data?.result?.images;
    if (Array.isArray(images)) {
        const urls = [];
        for (const item of images) if (item && typeof item === "object") pushHttpUrls(urls, item.url);
        if (urls.length) return dedupe(urls);
    }
    if (d.result && typeof d.result === "object") {
        const urls = [];
        pushHttpUrls(urls, d.result.url);
        if (urls.length) return dedupe(urls);
    }
    if (d.url) {
        const urls = [];
        pushHttpUrls(urls, d.url);
        if (urls.length) return dedupe(urls);
    }
    for (const key of ["data", "sourceData", "images", "result", "results", "resultImages", "output", "task_result", "items"]) {
        if (d[key] != null) {
            const r = extractImageUrls(d[key]);
            if (r.length) return r;
        }
    }
    return [];
}

const VIDEO_URL_HINT = /\.(mp4|webm|mov|m3u8)(\?|#|$)/i;

/** 视频类：result_url / video_url 等优先，不把参考图 url 当结果 */
function extractVideoUrls(d) {
    const preferred = [];
    const fallback = [];
    const walk = (data) => {
        if (!data) return;
        if (typeof data === "string") {
            if (isHttpUrl(data)) (VIDEO_URL_HINT.test(data) ? preferred : fallback).push(data);
            return;
        }
        if (Array.isArray(data)) { data.forEach(walk); return; }
        if (typeof data !== "object") return;
        pushHttpUrls(preferred, data.result_url);
        pushHttpUrls(preferred, data.cld2VideoUrl);
        pushHttpUrls(preferred, data.video_url);
        pushHttpUrls(preferred, data.video);
        pushHttpUrls(preferred, data.result_file);
        const urlValues = [];
        pushHttpUrls(urlValues, data.url);
        for (const url of urlValues) {
            const mimeKind = mediaKindFromMime(data.mime_type || data.mimeType);
            if (VIDEO_URL_HINT.test(url) || mimeKind === "video") preferred.push(url);
            else fallback.push(url);
        }
        for (const key of ["data", "result", "results", "output", "sourceData", "task_result", "videos"]) {
            if (data[key] != null) walk(data[key]);
        }
    };
    walk(d);
    return dedupe(preferred.length ? preferred : fallback);
}

/** 音频类：audio_url / cld2AudioUrl，下钻 music */
function extractAudioUrls(d) {
    const out = [];
    const walk = (data) => {
        if (!data) return;
        if (typeof data === "string") { if (isHttpUrl(data)) out.push(data); return; }
        if (Array.isArray(data)) { data.forEach(walk); return; }
        if (typeof data !== "object") return;
        pushHttpUrls(out, data.audio_url);
        pushHttpUrls(out, data.cld2AudioUrl);
        if (Array.isArray(data.audios)) {
            for (const item of data.audios) {
                if (typeof item === "string") pushHttpUrls(out, item);
                else if (item && typeof item === "object") pushHttpUrls(out, item.url);
            }
        }
        for (const key of ["data", "result", "results", "output", "sourceData", "task_result", "items", "music"]) {
            if (data[key] != null) walk(data[key]);
        }
    };
    walk(d);
    return dedupe(out);
}

/** 按 model_name 类型优先提取消费记录 source 中的资源 URL，主类型取不到时跨类型兜底 */
function extractResourceUrls(source, modelName) {
    const parsed = parseConsumptionSource(source);
    if (!parsed) return [];
    if (isHttpUrl(parsed)) return [parsed];

    const kind = consumptionResourceKind(modelName);
    let urls = [];
    if (kind === "image") urls = extractImageUrls(parsed);
    else if (kind === "video") urls = extractVideoUrls(parsed);
    else urls = extractAudioUrls(parsed);

    if (!urls.length) urls = kind === "image" ? extractVideoUrls(parsed) : extractImageUrls(parsed);
    return urls;
}

function messageContent(source) {
    const data = parseConsumptionSource(source);
    if (!data || typeof data !== "object") return "";
    const choices = data.choices;
    if (!Array.isArray(choices)) return "";
    return choices
        .map(choice => typeof choice?.message?.content === "string" ? choice.message.content.trim() : "")
        .filter(Boolean)
        .join("\n");
}

const COPY_ICON = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`;
const INFO_ICON = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>`;

function usageObject(data) {
    if (!data || typeof data !== "object") return null;
    if (data.usage && typeof data.usage === "object") return data.usage;
    const inner = data.data;
    return inner && typeof inner === "object" && inner.usage && typeof inner.usage === "object" ? inner.usage : null;
}

function usageJson(source) {
    let text = typeof source === "string" ? source : "";
    if (typeof source === "string") {
        try {
            const parsed = JSON.parse(source);
            const usage = usageObject(parsed);
            if (usage) return JSON.stringify(usage, null, 2);
            if (typeof parsed === "string") text = parsed;
        } catch {}
    } else {
        const usage = usageObject(source);
        return usage ? JSON.stringify(usage, null, 2) : "";
    }
    let found = null;
    for (const line of text.split(/\r?\n/)) {
        const payload = line.trim().replace(/^data:\s*/, "");
        if (!payload.startsWith("{")) continue;
        try {
            const usage = usageObject(JSON.parse(payload));
            if (usage) found = usage;
        } catch {}
    }
    return found ? JSON.stringify(found, null, 2) : "";
}

function hideUsagePop() {
    document.querySelector(".sv-cr-usage")?.remove();
}

function openUsage(e, text) {
    hideUsagePop();
    const rect = e.currentTarget.getBoundingClientRect();
    const pop = $el("pre.sv-cr-usage", {
        textContent: text,
        style: {
            top: Math.max(8, Math.min(rect.top, window.innerHeight - 328)) + "px",
            left: Math.max(8, rect.left - 368) + "px",
        },
    });
    pop.addEventListener("click", (ev) => ev.stopPropagation());
    document.body.appendChild(pop);
}

function showCopyToast(msg) {
    const toast = $el("div.sv-cr-toast", { textContent: msg });
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 1600);
}

async function copyText(text) {
    if (!text) return;
    try {
        await navigator.clipboard.writeText(text);
        showCopyToast("复制成功");
    } catch {}
}

function isSuccess(item) {
    return item.status === 1 && parseFloat(item.amount || 0) !== 0;
}

function payerId(item) {
    const payer = Number(item.payer_id || 0);
    const user = Number(item.user_id || 0);
    if (!payer || payer === user) return "-";
    return String(payer);
}

function formatAmount(item) {
    const amount = parseFloat(item.amount || 0);
    if (amount === 0) return "-";
    return isSuccess(item) ? `-¥${amount.toFixed(6)}` : `+¥${amount.toFixed(6)}`;
}

export function showConsumptionRecordsDialog() {
    if (recordsDialog) { recordsDialog.remove(); recordsDialog = null; }
    currentPage = 1;

    injectStyle("sv-consumption-style", `
        .sv-cr-overlay { position:fixed; inset:0; background:rgba(0,0,0,0.7); display:flex; justify-content:center; align-items:center; z-index:10001; }
        .sv-cr-dialog { background:linear-gradient(180deg,#1a2a3a,#0d1a24); border-radius:12px; padding:30px; width:1360px; max-width:94vw; max-height:80vh; position:relative; display:flex; flex-direction:column; }
        .sv-cr-title { color:#2dd4bf; font-size:18px; font-weight:bold; margin-bottom:12px; display:flex; align-items:center; gap:8px; }
        .sv-cr-filter { display:none; margin-bottom:12px; background:#0d1a24; color:white; border:1px solid #334455; border-radius:4px; padding:6px 10px; }
        .sv-cr-close { position:absolute; top:16px; right:16px; background:none; border:none; color:#667788; font-size:24px; cursor:pointer; }
        .sv-cr-close:hover { color:white; }
        .sv-cr-content { flex:1; overflow-y:auto; margin-bottom:16px; }
        .sv-cr-head, .sv-cr-row { display:grid; grid-template-columns: 1.3fr 1.1fr 64px 120px 88px 130px 96px 80px 64px; gap:8px; align-items:center; white-space:nowrap; }
        .sv-cr-usage { position:fixed; z-index:10020; width:360px; max-height:320px; overflow:auto; margin:0; background:#102938; color:#d7e3ea; border:1px solid #334455; border-radius:8px; box-shadow:0 8px 24px rgba(0,0,0,.35); padding:10px 12px; font-size:12px; line-height:1.5; white-space:pre-wrap; word-break:break-word; }
        .sv-cr-head { color:#8899aa; font-size:12px; padding:8px; border-bottom:1px solid #334455; text-align:center; }
        .sv-cr-row { color:white; font-size:12px; padding:8px; border-bottom:1px solid #334455; text-align:center; min-height:42px; }
        .sv-cr-row:hover { background:#1e3a4a; }
        .sv-cr-list.loading { opacity:0.45; pointer-events:none; transition:opacity .15s; }
        .sv-cr-model { font-weight:600; overflow-wrap:anywhere; }
        .sv-cr-copy { color:#8899aa; cursor:pointer; justify-self:center; display:inline-flex; }
        .sv-cr-copy:hover { color:#2dd4bf; }
        .sv-cr-toast { position:fixed; left:50%; bottom:48px; transform:translateX(-50%); background:#1e3a4a; color:#a7f3d0; border:1px solid #2dd4bf40; border-radius:8px; padding:8px 14px; z-index:10020; font-size:13px; }
        .sv-cr-badge { padding:3px 8px; border-radius:4px; font-size:12px; }
        .sv-cr-success { background:#22c55e20; color:#22c55e; }
        .sv-cr-fail    { background:#ef444420; color:#ef4444; }
        .sv-cr-empty { text-align:center; color:#667788; padding:40px; }
        .sv-cr-link { color:#2dd4bf; font-size:12px; padding:3px 8px; border:1px solid #2dd4bf40; border-radius:4px; cursor:pointer; background:none; text-decoration:none; }
        .sv-cr-link:hover { background:#2dd4bf20; }
        .sv-cr-none { color:#445566; font-size:12px; }
        .sv-cr-preview-overlay { position:fixed; inset:0; background:rgba(0,0,0,0.85); display:flex; justify-content:center; align-items:center; z-index:10010; }
        .sv-cr-preview-box { position:relative; max-width:90vw; max-height:90vh; display:flex; align-items:center; justify-content:center; }
        .sv-cr-preview-close { position:absolute; top:-36px; right:0; background:none; border:none; color:white; font-size:28px; cursor:pointer; }
        .sv-cr-preview-media { max-width:85vw; max-height:85vh; border-radius:8px; }
        .sv-cr-preview-nav { position:absolute; top:50%; transform:translateY(-50%); background:rgba(0,0,0,0.5); border:none; color:white; font-size:36px; cursor:pointer; border-radius:4px; padding:4px 10px; }
        .sv-cr-preview-prev { left:-48px; }
        .sv-cr-preview-next { right:-48px; }
        .sv-cr-preview-count { position:absolute; bottom:-28px; left:50%; transform:translateX(-50%); color:#8899aa; font-size:13px; }
    ` + paginationCss("sv-cr"));

    let memberId = 0;
    const filter = $el("select.sv-cr-filter");
    filter.onchange = () => { memberId = Number(filter.value) || 0; loadPage(1); };
    const contentDiv = $el("div.sv-cr-content", {}, [
        $el("div.sv-cr-empty", { textContent: "加载中..." })
    ]);
    const prevBtn  = $el("button.sv-cr-page-btn", { textContent: "上一页", onclick: () => loadPage(currentPage - 1) });
    const nextBtn  = $el("button.sv-cr-page-btn", { textContent: "下一页", onclick: () => loadPage(currentPage + 1) });
    const pageInfo = $el("span.sv-cr-page-info");

    contentDiv.addEventListener("scroll", hideUsagePop);

    recordsDialog = $el("div.sv-cr-overlay", {}, [
        $el("div.sv-cr-dialog", { onclick: hideUsagePop }, [
            $el("button.sv-cr-close", { textContent: "×", onclick: hideConsumptionDialog }),
            $el("div.sv-cr-title", { innerHTML: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:18px;height:18px"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg> 消费记录` }),
            filter,
            contentDiv,
            $el("div.sv-cr-pagination", {}, [prevBtn, pageInfo, nextBtn])
        ])
    ]);

    document.body.appendChild(recordsDialog);
    authedGet("/account/team", getToken()).then((res) => {
        const joined = (res?.data?.owned || []).filter((row) => row.status === 2);
        if (!joined.length) return;
        filter.appendChild(new Option("全部", "0"));
        for (const row of joined) filter.appendChild(new Option(`成员 ${row.member_id}`, String(row.member_id)));
        filter.style.display = "inline-block";
    }).catch(() => {});
    loadPage(1);

    let previewUrls = [], previewIdx = 0, previewKind = "image", previewEl = null;

    function openPreview(urls, kind = "image", idx = 0) {
        if (previewEl) previewEl.remove();
        previewUrls = urls; previewIdx = idx; previewKind = kind || "image";
        previewEl = $el("div.sv-cr-preview-overlay", {});
        renderPreview();
        document.body.appendChild(previewEl);
    }
    function closePreview() { if (previewEl) { previewEl.remove(); previewEl = null; } }
    function mediaKindFromUrl(url, mime) {
        const ext = (String(url || "").split("?")[0].split(".").pop() || "").toLowerCase();
        if (["png","jpg","jpeg","webp","gif","bmp","svg","avif"].includes(ext)) return "image";
        if (["mp4","webm","mov","avi","mkv","m4v","m3u8"].includes(ext)) return "video";
        if (["mp3","wav","ogg","flac","aac","m4a","opus"].includes(ext)) return "audio";
        return mediaKindFromMime(mime);
    }
    function renderPreview() {
        if (!previewEl) return;
        previewEl.innerHTML = "";
        const url = previewUrls[previewIdx];
        const kind = mediaKindFromUrl(url) || previewKind;
        let media;
        if (kind === "image") {
            media = $el("img.sv-cr-preview-media", { src: url });
        } else if (kind === "video") {
            media = $el("video.sv-cr-preview-media", { src: url, controls: true, autoplay: true });
        } else if (kind === "audio") {
            media = $el("audio", { src: url, controls: true, autoplay: true });
        } else {
            media = Object.assign(document.createElement("a"), { href: url, target: "_blank", textContent: url, style: "color:#2dd4bf;word-break:break-all;" });
        }
        const box = $el("div.sv-cr-preview-box", {}, [
            $el("button.sv-cr-preview-close", { textContent: "×", onclick: closePreview }),
            media,
        ]);
        if (previewUrls.length > 1) {
            box.appendChild($el("button.sv-cr-preview-nav.sv-cr-preview-prev", { textContent: "‹", onclick: (e) => { e.stopPropagation(); previewIdx = (previewIdx - 1 + previewUrls.length) % previewUrls.length; renderPreview(); } }));
            box.appendChild($el("button.sv-cr-preview-nav.sv-cr-preview-next", { textContent: "›", onclick: (e) => { e.stopPropagation(); previewIdx = (previewIdx + 1) % previewUrls.length; renderPreview(); } }));
            box.appendChild($el("div.sv-cr-preview-count", { textContent: `${previewIdx + 1}/${previewUrls.length}` }));
        }
        previewEl.appendChild(box);
    }

    async function loadPage(page) {
        page = Math.max(1, parseInt(page) || 1);
        const token = getToken();
        if (!token) { showLoginDialog(); return; }

        const isFirst = !contentDiv.querySelector(".sv-cr-list");
        if (!isFirst) contentDiv.querySelector(".sv-cr-list")?.classList.add("loading");
        prevBtn.disabled = true;
        nextBtn.disabled = true;

        try {
            const member = memberId ? `&member_id=${memberId}` : "";
            const data = await authedGet(`/account/consumption-records?page=${page}&page_size=20${member}`, token);
            if (data.code === 200 && data.data) {
                const d           = data.data;
                const items       = d.list || [];
                const total       = d.total || 0;
                const totalPages  = d.total_pages ?? (Math.ceil(total / 20) || 1);
                currentPage       = d.page ?? page;

                if (items.length === 0) {
                    contentDiv.innerHTML = '<div class="sv-cr-empty">暂无消费记录</div>';
                } else {
                    const list = $el("div.sv-cr-list");
                    list.appendChild($el("div.sv-cr-head", {}, [
                        $el("span", { textContent: "时间" }),
                        $el("span", { textContent: "模型" }),
                        $el("span", { textContent: "状态" }),
                        $el("span", { textContent: "发起ID" }),
                        $el("span", { textContent: "付款ID" }),
                        $el("span", { textContent: "消费金额" }),
                        $el("span", { textContent: "资源<2h" }),
                        $el("span", { textContent: "资源网址" }),
                        $el("span", { textContent: "详情" }),
                    ]));
                    for (const item of items) {
                        const ok = isSuccess(item);
                        const modelLabel = recordModelLabel(item);
                        const urls = ok ? extractResourceUrls(item.source, modelLabel) : [];
                        const kind = consumptionResourceKind(modelLabel);
                        const content = urls.length ? "" : messageContent(item.source);
                        const resourceCell = urls.length
                            ? $el("button.sv-cr-link", { textContent: "打开", onclick: () => openPreview(urls, kind) })
                            : content
                                ? $el("span.sv-cr-copy", { innerHTML: COPY_ICON, title: "复制", onclick: () => copyText(content) })
                                : $el("span.sv-cr-none", { textContent: "-" });
                        const urlCell = urls.length
                            ? $el("span.sv-cr-copy", { innerHTML: COPY_ICON, title: "复制", onclick: () => copyText(urls.join("\n")) })
                            : $el("span.sv-cr-none", { textContent: "-" });
                        const usage = usageJson(item.source);
                        const detailCell = usage
                            ? $el("span.sv-cr-copy", { innerHTML: INFO_ICON, title: "详情", onclick: (e) => { e.stopPropagation(); openUsage(e, usage); } })
                            : $el("span.sv-cr-none", { textContent: "-" });
                        list.appendChild($el("div.sv-cr-row", {}, [
                            $el("div", { textContent: fmtTime(item.created_at) }),
                            $el("div.sv-cr-model", { textContent: item.custom_name || item.model_name || "-" }),
                            $el("div", {}, [$el("span.sv-cr-badge", { textContent: ok ? "成功" : "失败", className: `sv-cr-badge ${ok ? "sv-cr-success" : "sv-cr-fail"}` })]),
                            $el("div", { textContent: item.user_id || "-" }),
                            $el("div", { textContent: payerId(item) }),
                            $el("div", { textContent: formatAmount(item), style: { color: ok ? "#ef4444" : "#22c55e", fontWeight: "700" } }),
                            resourceCell,
                            urlCell,
                            detailCell,
                        ]));
                    }
                    contentDiv.innerHTML = "";
                    contentDiv.appendChild(list);
                }

                pageInfo.textContent = `第 ${currentPage} / ${totalPages} 页，共 ${total} 条`;
                prevBtn.disabled = currentPage <= 1;
                nextBtn.disabled = currentPage >= totalPages;
            } else {
                contentDiv.innerHTML = `<div class="sv-cr-empty">${data.message || "获取记录失败"}</div>`;
            }
        } catch {
            contentDiv.innerHTML = '<div class="sv-cr-empty">网络错误，请稍后重试</div>';
        }
    }
}

export function hideConsumptionDialog() {
    hideUsagePop();
    if (recordsDialog) recordsDialog.style.display = "none";
}
