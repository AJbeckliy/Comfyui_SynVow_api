/**
 * SynVow 节点执行中在节点上显示取消轮询按钮
 * 点击后调用 /interrupt 中断 ComfyUI 队列，后台 API 继续运行
 */
import { app } from "../../../scripts/app.js";

const SYNVOW_NODE_TYPES = new Set([
    "SynVowSeedance",
    "SynVowSeedance25",
    "SynVowWanVideo",
    "SynVowGrokVideo",
    "SynVowVeo31",
    "SynVowOmniFlash",
    "SynVowMuseVideo",
    "SynVowMiniMaxTextToVideo",
    "SynVowMiniMaxFirstLastFrame",
    "SynVowMiniMaxReferenceToVideo",
    "SynVowSuno6",
    "SynVowDoubaoAudio",
    "SynVowGptImage2",
    "SynVowGptImage2_TBatch",
    "SynVowGptImage2_IBatch",
    "SynVowGptImage2_TIBatch",
    "SynVowGptImage2ProductStudio",
    "SynVowGptImage2Alpha_TBatch",
    "SynVowMaiImage",
    "SynVowMaiImage_TBatch",
    "SynVowMaiImage_IBatch",
    "SynVowMaiImage_TIBatch",
    "SynVowNanoBanana",
    "SynVowNanoBanana_TBatch",
    "SynVowNanoBanana_IBatch",
    "SynVowNanoBanana_TIBatch",
    "SynVowJimeng",
    "SynVowJimeng_TBatch",
    "SynVowJimeng_IBatch",
    "SynVowJimeng_TIBatch",
    "SynVowGkImage",
    "SynVowGkImage_TBatch",
    "SynVowGkImage_IBatch",
    "SynVowGkImage_TIBatch",
    "SynVowGkImage20",
    "SynVowGkImage20_TBatch",
    "SynVowGkImage20_IBatch",
    "SynVowGkImage20_TIBatch",
    "SynVowMidjourneyText",
    "SynVowMidjourneyBlend",
    "SynVowMidjourneyEdit",
    "SynVowDyHome",
]);

function addCancelWidget(node) {
    if (node.widgets?.find(w => w.name === "取消轮询")) return;
    const btn = node.addWidget("button", "取消轮询", null, () => {
        btn.value = "已发送中断信号";
        fetch("/interrupt", { method: "POST" }).catch(e => {
            console.error("[SynVow] interrupt failed:", e);
        });
        setTimeout(() => { btn.value = "取消轮询"; }, 3000);
    });
    btn.serialize = false;
}

const SEEDANCE_RATIOS = ["adaptive", "16:9", "9:16", "4:3", "3:4", "1:1", "21:9"];
const SEEDANCE_DJ_RATIOS = SEEDANCE_RATIOS.slice(1);
const SEEDANCE_RES_4K = ["480p", "720p", "1080p", "4k"];
const SEEDANCE_RES_720 = SEEDANCE_RES_4K.slice(0, 2);
const GPT_IMAGE_RESOLUTIONS = ["1K", "2K", "4K"];
const GPT_Q6 = ["auto", "low", "medium", "high", "xhigh", "max"];
const GPT_Q4 = GPT_Q6.slice(0, 4);
const GPT_ASPECTS = [
    "auto", "1:1", "16:9", "9:16", "4:3", "3:4", "5:4", "4:5",
    "3:2", "2:3", "3:1", "1:3", "2:1", "1:2", "21:9", "9:21",
];
const GPT_WD_ASPECTS = [
    "auto", "1:1", "16:9", "9:16", "4:3", "3:4", "3:2", "2:3", "5:4", "4:5", "21:9",
];
const N2_ULTRA = ["1:4", "4:1", "1:8", "8:1"];
const N2_ASPECTS = [
    "auto", "1:1", "3:2", "2:3", "4:3", "3:4", "16:9", "9:16", "5:4", "4:5", "21:9", ...N2_ULTRA,
];
const NPRO_ASPECTS = [
    "auto", "1:1", "2:3", "3:2", "3:4", "4:3", "4:5", "5:4", "9:16", "16:9", "21:9",
];
const N_SIZES = ["1K", "2K", "4K"];
const N3_SIZES = [...N_SIZES, "8K"];
const WAN_WD_RES = ["480P", "720P", "1080P"];
const WAN_CH_RES = ["480p", "720p", "1080p", "4k"];
const DOUBAO_RATES_WAV = ["8000", "16000", "24000", "32000", "40000", "44100", "48000"];
const DOUBAO_RATES_MP3 = ["8000", "16000", "24000", "32000", "44100", "48000"];

function durationOpts(lo, hi) {
    return Array.from({ length: hi - lo + 1 }, (_, i) => String(lo + i));
}

function widget(node, name) {
    return node.widgets?.find(w => w.name === name);
}

function setCombo(w, opts, prefer) {
    if (!w) return;
    if (w.options) w.options.values = opts;
    if (!opts.includes(w.value)) w.value = opts.includes(prefer) ? prefer : opts[0];
}

function setFieldHidden(node, name, hidden) {
    const w = widget(node, name);
    if (w) {
        w.hidden = hidden;
        if (hidden) w.y = -1e6;
    }
    if (!hidden) return;
    const idx = node.inputs?.findIndex(s => s.name === name || s.widget?.name === name) ?? -1;
    if (idx >= 0) node.disconnectInput?.(idx);
}

function bindByWidgets(node, names, apply) {
    const key = `_svBind_${names.join("_")}`;
    if (typeof node[key] === "function") {
        node[key]();
        return;
    }
    const ws = names.map(n => widget(node, n));
    if (!ws[0]) return;
    const run = () => {
        apply();
        const computed = node.computeSize?.();
        if (computed && node.size) {
            node.setSize?.([Math.max(node.size[0], computed[0]), computed[1]]);
        }
        node.arrange?.();
        node.setDirtyCanvas?.(true, true);
    };
    node[key] = run;
    for (const w of ws) {
        if (!w) continue;
        const prev = w.callback;
        w.callback = function () {
            const r = prev?.apply(this, arguments);
            run();
            return r;
        };
    }
    run();
}

function bindByModel(node, modelName, apply) {
    bindByWidgets(node, [modelName], () => {
        apply(String(widget(node, modelName)?.value || ""));
    });
}

function bindWidgetOptions(node) {
    const t = String(node.type || "");
    if (t === "SynVowSeedance25") {
        bindByModel(node, "model", v => {
            const dj = v === "sd2.5-dj" || v === "sd2.5-特惠版";
            const flash = v === "seedance-2-5-flash";
            setCombo(widget(node, "resolution"), flash ? SEEDANCE_RES_720 : SEEDANCE_RES_4K, "720p");
            setCombo(widget(node, "ratio"), dj ? SEEDANCE_DJ_RATIOS : SEEDANCE_RATIOS, dj ? "16:9" : "adaptive");
            setFieldHidden(node, "generate_audio", dj);
        });
        return;
    }
    if (t === "SynVowSeedance") {
        bindByModel(node, "model", v => {
            const dj = v === "sd2.0-dj" || v === "sd2.0-特惠版";
            const res4k = v === "seedance-2.0" || dj;
            setCombo(widget(node, "resolution"), res4k ? SEEDANCE_RES_4K : SEEDANCE_RES_720, "720p");
            setCombo(widget(node, "ratio"), dj ? SEEDANCE_DJ_RATIOS : SEEDANCE_RATIOS, dj ? "16:9" : "adaptive");
            setFieldHidden(node, "with_audio", dj);
        });
        return;
    }
    if (t.startsWith("SynVowJimeng")) {
        bindByWidgets(node, ["model_type", "background"], () => {
            const v = String(widget(node, "model_type")?.value || "");
            const is55 = v.includes("即梦5.5");
            const transparent = widget(node, "background")?.value === "transparent";
            setFieldHidden(node, "background", !is55);
            setCombo(widget(node, "output_format"), is55 && transparent ? ["png"] : ["png", "jpeg"], "png");
        });
        return;
    }
    if (t.startsWith("SynVowGptImage2")) {
        bindByModel(node, "model_type", v => {
            const lock1k = v.includes("1k-");
            const wd = v === "gpt-image-2.5-wd" || v.includes("PT2.5-稳定");
            const pt26 = v === "gpt-image-2.6-wd" || v.includes("PT2.6-稳定");
            const pt26qy = v.includes("gpt-image-2.6-1k-qy") || v.includes("PT2.6-1k-企业");
            const pt26dj = v.includes("gpt-image-2.6-1k-dj") || v.includes("PT2.6-1k-低价");
            const pt26ch = v.includes("gpt-image-2.6-ch") || v.includes("PT2.6-超惠");
            const pt25 = v.includes("gpt-image-2.5") || v.includes("PT2.5");
            const is1k2609 = v.includes("1k-2609");
            const g2stable = v === "gpt-image-2-稳定" || v.includes("全能G2-稳定");
            const showStyle = pt26 || pt26qy || pt26ch || (pt25 && !is1k2609);
            const showQuality = !g2stable && !is1k2609 && !wd && !pt26dj;
            const qW = widget(node, "quality");
            const aW = widget(node, "aspect_ratio");
            setCombo(widget(node, "resolution"), lock1k ? ["1K"] : GPT_IMAGE_RESOLUTIONS, "1K");
            setCombo(qW, (pt25 || pt26 || pt26qy || pt26ch) && showQuality ? GPT_Q6 : GPT_Q4, pt26 ? "medium" : "auto");
            setCombo(aW, wd || pt26 ? GPT_WD_ASPECTS : GPT_ASPECTS, aW?.value === "auto" ? "auto" : "1:1");
            setFieldHidden(node, "gpt_style", !showStyle);
            setFieldHidden(node, "quality", !showQuality);
            setFieldHidden(node, "transparent", !(showStyle && !wd && !pt26 && !pt26qy && !pt26ch));
            setFieldHidden(node, "resolution", pt26dj);
        });
        return;
    }
    if (t.startsWith("SynVowNanoBanana")) {
        bindByWidgets(node, ["model_type", "generation_mode"], () => {
            const v = String(widget(node, "model_type")?.value || "");
            const n3 = v.includes("全能N3");
            const upscale = n3 && widget(node, "generation_mode")?.value === "放大";
            const ch = v.includes("全能N2-超惠");
            const pro = !ch && /pro/i.test(v);
            const opts = ch ? N2_ASPECTS.filter(r => !N2_ULTRA.includes(r)) : pro ? NPRO_ASPECTS : N2_ASPECTS;
            setCombo(widget(node, "aspect_ratio"), opts, "1:1");
            setCombo(widget(node, "image_size"), n3 ? N3_SIZES : N_SIZES, "2K");
            setFieldHidden(node, "generation_mode", !n3);
            setFieldHidden(node, "background", !n3 || upscale);
            setFieldHidden(node, "aspect_ratio", upscale);
            setFieldHidden(node, "prompt", upscale);
        });
        return;
    }
    if (t === "SynVowWanVideo") {
        bindByModel(node, "model", v => {
            const ch = v.includes("happywan");
            const prime = v.includes("Prime");
            setCombo(widget(node, "resolution"), ch ? WAN_CH_RES : WAN_WD_RES, ch ? "720p" : "720P");
            setCombo(widget(node, "duration"), durationOpts(prime ? 4 : 2, ch ? 45 : 30), "5");
            setFieldHidden(node, "audio", ch);
        });
        return;
    }
    if (t === "SynVowDoubaoAudio") {
        bindByWidgets(node, ["model", "audio_mode", "format"], () => {
            const model = String(widget(node, "model")?.value || "");
            const seed15 = model.includes("seed-audio-1.5");
            const mode = String(widget(node, "audio_mode")?.value || "");
            const fmt = String(widget(node, "format")?.value || "wav");
            const text = mode === "文生音频";
            const ref = mode === "多模态参考";
            const separate = mode === "音频分轨";
            const dubbing = mode === "视频翻配";
            const showVoice = !seed15 || text || ref;
            const showTextFields = !seed15 || !dubbing;
            const audioCap = !seed15 ? 3 : ref ? 6 : separate ? 1 : 0;
            setFieldHidden(node, "audio_mode", !seed15);
            setFieldHidden(node, "target_language", !(seed15 && dubbing));
            setFieldHidden(node, "sample_rate", !showTextFields);
            setFieldHidden(node, "speech_rate", !showVoice);
            setFieldHidden(node, "loudness_rate", !showVoice);
            setFieldHidden(node, "pitch_rate", !showVoice);
            setFieldHidden(node, "prompt", !showTextFields);
            setFieldHidden(node, "video_path", !(seed15 && (ref || dubbing)));
            for (let i = 1; i <= 6; i++) setFieldHidden(node, `audio_path_${i}`, i > audioCap);
            setCombo(
                widget(node, "sample_rate"),
                seed15 || fmt === "mp3" ? DOUBAO_RATES_MP3 : DOUBAO_RATES_WAV,
                seed15 ? "44100" : "24000",
            );
        });
        return;
    }
    if (t === "SynVowSuno6") {
        bindByWidgets(node, ["task_kind", "mode", "instrumental"], () => {
            const kind = String(widget(node, "task_kind")?.value || "");
            const custom = String(widget(node, "mode")?.value || "") === "自定义";
            const extend = kind === "延长";
            const inst = !!widget(node, "instrumental")?.value;
            setFieldHidden(node, "continue_at", !extend);
            setFieldHidden(node, "instrumental", extend);
            setFieldHidden(node, "vocal_gender", !(extend || !inst));
            for (const name of ["duration", "title", "tags", "negative_tags"]) {
                setFieldHidden(node, name, !custom);
            }
            setFieldHidden(node, "audio_path", !(kind === "翻唱" || extend));
        });
        return;
    }
    if (t === "SynVowDyHome") {
        bindByWidgets(node, ["mode"], () => {
            const mode = String(widget(node, "mode")?.value || "");
            setFieldHidden(node, "count", mode !== "最新作品");
            setFieldHidden(node, "page", mode !== "页码获取");
            setFieldHidden(node, "page_size", mode !== "页码获取");
            setFieldHidden(node, "start", mode !== "区间获取");
            setFieldHidden(node, "end", mode !== "区间获取");
        });
    }
}

function enhanceNode(node) {
    if (node.type !== "SynVowDyHome") addCancelWidget(node);
    bindWidgetOptions(node);
}

app.registerExtension({
    name: "SynVow.CancelPoll",

    async beforeRegisterNodeDef(nodeType, nodeData) {
        if (!SYNVOW_NODE_TYPES.has(nodeData.name)) return;
        const orig = nodeType.prototype.onNodeCreated;
        nodeType.prototype.onNodeCreated = function () {
            const result = orig?.apply(this, arguments);
            setTimeout(() => enhanceNode(this), 0);
            return result;
        };

        const origConfigure = nodeType.prototype.onConfigure;
        nodeType.prototype.onConfigure = function () {
            const result = origConfigure?.apply(this, arguments);
            setTimeout(() => enhanceNode(this), 0);
            return result;
        };
    },

    async setup() {
        setTimeout(() => {
            for (const node of app.graph._nodes || []) {
                if (SYNVOW_NODE_TYPES.has(node.type)) enhanceNode(node);
            }
        }, 500);
    },

    afterConfigureGraph() {
        setTimeout(() => {
            for (const node of app.graph._nodes || []) {
                if (SYNVOW_NODE_TYPES.has(node.type)) enhanceNode(node);
            }
        }, 0);
    },
});
