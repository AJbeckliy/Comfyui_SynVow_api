/**
 * SynVow 消费记录对话框
 */
import { $el, getToken, injectStyle, authedGet, fmtTime, paginationCss } from "./dom.js";
import { showLoginDialog } from "./synvow_login.js";

let recordsDialog = null;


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
    if (/grok-image|gk.*图像/.test(m)) return "image";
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

// 先取结果字段，最后才使用顶层 url，避免把参考图当成输出。
function extractResourceUrls(source) {
    const data = parseConsumptionSource(source);
    if (isHttpUrl(data)) return [data];
    if (Array.isArray(data)) return dedupe(data.flatMap(extractResourceUrls));
    if (!data || typeof data !== "object") return [];
    const out = [];
    const add = value => pushHttpUrls(out, value);
    const objects = [data, data.result].filter(Boolean);
    for (const obj of objects) {
        for (const key of ["mp4_url", "video_url", "official_video_url", "stable_video_url",
            "result_url", "result_file", "video", "cld2VideoUrl", "cld2AudioUrl",
            "audio_url", "audioUrl", "audio_urls"]) add(obj[key]);
        add(obj.content?.url);
        if (obj === data.result) add(obj.url ?? obj);
        for (const key of ["audios", "images", "resultImages", "videos", "items", "music"]) {
            if (!Array.isArray(obj[key])) continue;
            for (const media of obj[key]) {
                add(media?.result_url);
                add(media?.video_url);
                add(media?.audio_url);
                add(media?.cld2AudioUrl);
                add(media?.audioUrl);
                add(media?.audio_urls);
                add(media?.url ?? media);
                if (key === "music") {
                    add(media?.image_url);
                    add(media?.image_large_url);
                }
            }
        }
    }
    const images = [];
    for (const obj of objects) pushHttpUrls(images, obj.image_urls);
    if (images.length) add(images);
    else for (const obj of objects) add(obj.grid_image_url);
    if (Array.isArray(data.results)) add(data.results.flatMap(extractResourceUrls));
    if (!out.length) {
        for (const key of ["data", "output", "task_result", "sourceData", "task", "result"]) {
            if (data[key]) add(extractResourceUrls(data[key]));
        }
    }
    if (!out.length) add(data.url);
    return dedupe(out);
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

function detailText(value) {
    if (value == null) return "";
    if (typeof value === "string") {
        if (!value.trim()) return "";
        try { value = JSON.parse(value); } catch { return value; }
    }
    return JSON.stringify(value, null, 2);
}

function hideUsagePop() {
    document.querySelector(".sv-cr-usage")?.remove();
}

async function openUsage(e, item, field) {
    e.stopPropagation();
    hideUsagePop();
    const rect = e.currentTarget.getBoundingClientRect();
    const body = $el("pre", { textContent: "加载中…" });
    const copy = $el("button.sv-cr-link", { innerHTML: COPY_ICON, title: "复制", hidden: true,
        onclick: () => copyText(body.textContent) });
    const pop = $el("div.sv-cr-usage", {
        style: {
            top: Math.max(8, Math.min(rect.top, window.innerHeight - 328)) + "px",
            left: Math.max(8, rect.left - 368) + "px",
        },
    }, [copy, body]);
    document.body.appendChild(pop);
    try {
        if (!detailText(item[field]) && !item.detailLoaded) {
            const res = await authedGet("/account/consumption-records/" + encodeURIComponent(item.id), getToken());
            if (res?.code !== 200 || !res.data) throw new Error();
            item.request_body = res.data.request_body ?? item.request_body;
            item.client_response = res.data.client_response ?? item.client_response;
            item.detailLoaded = true;
        }
        if (!pop.isConnected) return;
        const text = detailText(item[field]);
        body.textContent = text || "-";
        copy.hidden = !text;
    } catch {
        if (pop.isConnected) body.textContent = "加载失败，请重新点击详情";
    }
}

function detailCell(item, flag, field, title) {
    return (item[flag] ?? item[field])
        ? $el("button.sv-cr-copy", { innerHTML: INFO_ICON, title, onclick: e => openUsage(e, item, field) })
        : $el("span.sv-cr-none", { textContent: "-" });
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
    } catch { showCopyToast("复制失败"); }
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
    hideUsagePop();
    let currentPage = 1, pageRequest = 0;

    injectStyle("sv-consumption-style", `
        .sv-cr-overlay { position:fixed; inset:0; background:rgba(0,0,0,0.7); display:flex; justify-content:center; align-items:center; z-index:10001; }
        .sv-cr-dialog { background:linear-gradient(180deg,#1a2a3a,#0d1a24); border-radius:12px; padding:30px; width:1460px; box-sizing:border-box; max-width:94vw; max-height:80vh; position:relative; display:flex; flex-direction:column; }
        .sv-cr-title { color:#2dd4bf; font-size:18px; font-weight:bold; margin-bottom:12px; display:flex; align-items:center; gap:8px; }
        .sv-cr-filter { display:none; margin-bottom:12px; background:#0d1a24; color:white; border:1px solid #334455; border-radius:4px; padding:6px 10px; }
        .sv-cr-close { position:absolute; top:16px; right:16px; background:none; border:none; color:#667788; font-size:24px; cursor:pointer; }
        .sv-cr-close:hover { color:white; }
        .sv-cr-content { flex:1; overflow-y:auto; margin-bottom:16px; }
        .sv-cr-head, .sv-cr-row { display:grid; grid-template-columns: 155px 155px minmax(140px,1fr) 60px 95px 95px 105px 72px 64px 64px 44px; gap:8px; align-items:center; white-space:nowrap; }
        .sv-cr-list { min-width:1180px; }
        .sv-cr-row > div { overflow-wrap:anywhere; white-space:normal; }
        .sv-cr-head { position:sticky; top:0; background:#152534; z-index:1; }
        .sv-cr-usage pre { white-space:pre-wrap; overflow-wrap:anywhere; margin:0; font:inherit; }
        .sv-cr-usage button { float:right; position:sticky; top:0; background:#102938; }
        .sv-cr-usage { box-sizing:border-box; max-width:95vw; max-height:min(320px,90vh); position:fixed; z-index:10020; width:360px; overflow:auto; margin:0; background:#102938; color:#d7e3ea; border:1px solid #334455; border-radius:8px; box-shadow:0 8px 24px rgba(0,0,0,.35); padding:10px 12px; font-size:12px; line-height:1.5; white-space:pre-wrap; word-break:break-word; }
        .sv-cr-head { color:#8899aa; font-size:12px; padding:8px; border-bottom:1px solid #334455; text-align:center; }
        .sv-cr-row { color:white; font-size:12px; padding:8px; border-bottom:1px solid #334455; text-align:center; min-height:42px; }
        .sv-cr-row:hover { background:#1e3a4a; }
        .sv-cr-list.loading { opacity:0.45; pointer-events:none; transition:opacity .15s; }
        .sv-cr-model { white-space:normal; font-weight:600; overflow-wrap:anywhere; }
        .sv-cr-copy { border:0; background:none; color:#8899aa; cursor:pointer; justify-self:center; display:inline-flex; }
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
        recordsDialog.appendChild(previewEl);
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
        if (!token) { hideConsumptionDialog(); showLoginDialog(); return; }

        const request = ++pageRequest;
        hideUsagePop();
        const isFirst = !contentDiv.querySelector(".sv-cr-list");
        if (isFirst) contentDiv.replaceChildren($el("div.sv-cr-empty", { textContent: "加载中…" }));
        else contentDiv.querySelector(".sv-cr-list").classList.add("loading");
        prevBtn.disabled = true;
        nextBtn.disabled = true;

        try {
            const member = memberId ? `&member_id=${memberId}` : "";
            const data = await authedGet(`/account/consumption-records?page=${page}&page_size=20&view=list${member}`, token);
            if (request !== pageRequest || !contentDiv.isConnected) return;
            if (data.code === 200 && Array.isArray(data.data?.list)) {
                const d           = data.data;
                const items       = d.list || [];
                const total       = d.total || 0;
                const totalPages  = Math.max(1, Math.ceil(total / 20));
                currentPage       = Number(d.page) || page;

                if (items.length === 0) {
                    contentDiv.innerHTML = '<div class="sv-cr-empty">暂无消费记录</div>';
                } else {
                    const list = $el("div.sv-cr-list");
                    list.appendChild($el("div.sv-cr-head", {}, [
                        $el("span", { textContent: "消费时间" }),
                        $el("span", { textContent: "创建时间" }),
                        $el("span", { textContent: "模型" }),
                        $el("span", { textContent: "状态" }),
                        $el("span", { textContent: "发起ID" }),
                        $el("span", { textContent: "付款ID" }),
                        $el("span", { textContent: "消费金额" }),
                        $el("span", { textContent: "资源<2h" }),
                        $el("span", { textContent: "资源网址" }),
                        $el("span", { textContent: "用户请求" }),
                        $el("span", { textContent: "详情" }),
                    ]));
                    for (const item of items) {
                        const ok = isSuccess(item);
                        const modelLabel = recordModelLabel(item);
                        const urls = ok ? extractResourceUrls(item.source) : [];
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
                        list.appendChild($el("div.sv-cr-row", {}, [
                            $el("div", { textContent: fmtTime(item.created_at) }),
                            $el("div", { textContent: item.task_created_at ? fmtTime(item.task_created_at) : "-" }),
                            $el("div.sv-cr-model", { textContent: item.custom_name || item.model_name || "-" }),
                            $el("div", {}, [$el("span.sv-cr-badge", { textContent: ok ? "成功" : "失败", className: `sv-cr-badge ${ok ? "sv-cr-success" : "sv-cr-fail"}` })]),
                            $el("div", { textContent: item.user_id || "-" }),
                            $el("div", { textContent: payerId(item) }),
                            $el("div", { textContent: formatAmount(item), style: { color: ok ? "#ef4444" : "#22c55e", fontWeight: "700" } }),
                            resourceCell,
                            urlCell,
                            detailCell(item, "has_request", "request_body", "用户请求"),
                            detailCell(item, "has_response", "client_response", "返回用户"),
                        ]));
                    }
                    contentDiv.innerHTML = "";
                    contentDiv.appendChild(list);
                    contentDiv.scrollTop = 0;
                }

                pageInfo.textContent = `第 ${currentPage} / ${totalPages} 页，共 ${total} 条`;
                prevBtn.disabled = currentPage <= 1;
                nextBtn.disabled = currentPage >= totalPages;
            } else {
                throw new Error();
            }
        } catch {
            if (request !== pageRequest || !contentDiv.isConnected) return;
            pageInfo.textContent = "";
            contentDiv.replaceChildren($el("div.sv-cr-empty", {}, [
                $el("button.sv-cr-link", { textContent: "加载失败，点击重试", onclick: () => loadPage(page) })
            ]));
        }
    }
}

export function hideConsumptionDialog() {
    hideUsagePop();
    recordsDialog?.remove();
    recordsDialog = null;
}
