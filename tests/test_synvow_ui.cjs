const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { test } = require("node:test");

function source(name) {
    return fs.readFileSync(require.resolve("../web/" + name + ".js"), "utf8")
        .replace(/^import .*$/gm, "").replace(/^export /gm, "");
}

test("legacy workflow migration preserves links and is idempotent", () => {
    let extension;
    const ctx = { app: { registerExtension(e) { extension = e; } } };
    vm.runInNewContext(source("synvow_cancel_poll"), ctx);
    const graph = {
        nodes: [
            { type: "SynVowNanoBanana_TIBatch", widgets_values: ["nanobanana2-qy", "9:16", "2K", "reverse", 42, "fixed"] },
            { type: "SynVowSeedance2Video", id: 2, inputs: [...Array(8), { name: "video_path" }],
              widgets_values: ["prompt", "seedance2.0", "adaptive", "5", "720p", true, false, 123, "fixed"] },
            { type: "SynVowSeedance", widgets_values: ["", "seedance2.0-全能", "adaptive", "5", "720p", true, "quan_neng", "标准", 77] },
        ],
        links: [[5, 1, 0, 2, 8, "STRING"]],
    };
    extension.beforeConfigureGraph(graph);
    extension.beforeConfigureGraph(graph);
    assert.deepEqual([...graph.nodes[0].widgets_values], ["全能N2-企业", "生成", "9:16", "2K", "auto", 42, "fixed", "reverse"]);
    assert.equal(graph.links[0][4], 9);
    assert.equal(graph.nodes[1].widgets_values[6], 123);
    assert.equal(graph.nodes[2].widgets_values[6], 77);
    const widgets = ["model_type", "generation_mode", "image_size", "prompt"].map(name => ({ name, options: {} }));
    const [model, mode, size, prompt] = widgets;
    model.value = "全能N3-稳定";
    mode.value = "放大";
    size.value = "8K";
    ctx.bindWidgetOptions({ type: "SynVowNanoBanana", widgets, inputs: [{ name: "prompt" }], disconnectInput: assert.fail });
    assert(prompt.hidden);
    model.value = "全能N3-低价";
    model.callback();
    assert(!prompt.hidden && mode.hidden);
    assert.equal(size.value, "2K");
    assert.equal(mode.value, "生成");
    model.value = "全能N3-稳定";
    model.callback();
    assert(!mode.hidden && !prompt.hidden);
    assert.equal(mode.value, "生成");
});

test("consumption records load details on demand, retry, and ignore stale pages", async () => {
    const tick = () => new Promise(resolve => setImmediate(resolve));
    const calls = [], copied = [];
    const elements = new Map();
    function $el(name, attrs = {}, children = []) {
        const el = {
            ...attrs, children, isConnected: true, style: {}, classList: { add() {} },
            addEventListener() {}, getBoundingClientRect: () => ({ left: 500, top: 10 }),
            appendChild(child) { this.children.push(child); },
            replaceChildren(...next) { this.children = next; },
            remove() { this.isConnected = false; },
            querySelector(key) { return elements.get("div" + key); },
        };
        elements.set(name, el);
        return el;
    }
    const item = { id: 11, created_at: "charged", task_created_at: "created", status: 1, amount: 1,
        has_request: true, has_response: true, source: { result: { image_urls: ["https://test/result.png"] } } };
    const page = name => ({ code: 200, data: { total: 25, list: [{ ...item, model_name: name }] } });
    let finishOld;
    const ctx = {
        $el, injectStyle() {}, paginationCss: () => "", fmtTime: String, getToken: () => "mock",
        document: { body: $el("body"), querySelector: () => elements.get("div.sv-cr-usage") },
        window: { innerHeight: 800 }, navigator: { clipboard: { writeText: text => copied.push(text) } },
        setTimeout() {}, Option: class {},
        async authedGet(path) {
            calls.push(path);
            if (path === "/account/team") return { data: { owned: [{ member_id: 3, status: 2 }] } };
            if (path.endsWith("/11")) return { code: 200, data: { request_body: '{"p":1}', client_response: "reply" } };
            if (path.includes("member_id=3")) return page("filtered");
            if (path.includes("page=2")) return new Promise(resolve => { finishOld = resolve; });
            if (calls.length === 2) throw Error("offline");
            return page("initial");
        },
    };
    vm.runInNewContext(source("synvow_consumption_records"), ctx);
    ctx.showConsumptionRecordsDialog();
    await tick();
    assert.match(calls[1], /view=list/);
    await elements.get("button.sv-cr-link").onclick();
    const row = elements.get("div.sv-cr-row").children;
    assert.equal(row.length, 11);
    assert.equal(row[0].textContent, "charged");
    assert.equal(row[1].textContent, "created");
    await row[7].onclick();
    assert.equal(elements.get("img.sv-cr-preview-media").src, "https://test/result.png");
    for (const button of row.slice(9)) {
        await button.onclick({ currentTarget: button, stopPropagation() {} });
        await elements.get("button.sv-cr-link").onclick();
    }
    assert.equal(calls.filter(p => p.endsWith("/11")).length, 1);
    assert.equal(JSON.parse(copied[0]).p, 1);
    assert.equal(copied[1], "reply");
    const pending = elements.get("button.sv-cr-page-btn").onclick();
    const filter = elements.get("select.sv-cr-filter");
    filter.value = "3";
    filter.onchange();
    await tick();
    finishOld(page("stale"));
    await pending;
    assert.equal(elements.get("div.sv-cr-model").textContent, "filtered");
});

test("linked model, mode and batch ports survive changes and disconnection", async () => {
    let extension;
    const ctx = { queueMicrotask, app: { registerExtension(e) { extension = e; } } };
    vm.runInNewContext(source("synvow_cancel_poll"), ctx);
    class Node {}
    const node = new Node();
    node.type = "SynVowNanoBanana_TIBatch";
    await extension.beforeRegisterNodeDef(Node, { name: node.type });
    const values = { model_type: "全能N3-低价", generation_mode: "放大", image_size: "8K", prompt_order: "reverse" };
    node.widgets = Object.entries(values).map(([name, value]) => ({ name, value, options: {} }));
    node.inputs = ["model_type", "generation_mode", "image_size", "prompts_list"]
        .map((name, link) => ({ name, link }));
    const model = { type: "PrimitiveNode", widgets: [{ value: "全能N3-稳定" }] };
    const mode = { type: "PrimitiveNode", widgets: [{ value: "放大" }] };
    node.getInputNode = i => [model, mode][i];
    const prompts = node.inputs[3];
    prompts.label = "提示词";
    ctx.bindWidgetOptions(node);
    assert.equal(prompts.label, "提示词（停用）");
    assert(node.widgets[3].hidden);
    mode.widgets[0].value = "生成";
    node.widgets[1].callback();
    assert.equal(prompts.label, "提示词");
    assert(!node.widgets[3].hidden);
    model.type = "RuntimeModel";
    node.onConnectionsChange();
    await Promise.resolve();
    assert(!node.widgets[1].hidden);
    assert.equal(prompts.label, "提示词");
    node.inputs[0].link = null;
    node.onConnectionsChange();
    await Promise.resolve();
    assert.equal(node.inputs[1].label, "generation_mode（停用）");
    assert.equal(node.widgets[1].value, "放大");
    assert.equal(node.widgets[2].value, "8K");
    assert.deepEqual(node.inputs.map(s => s.link), [null, 1, 2, 3]);
});

test("audio links retain their positions and recover their labels", () => {
    const ctx = { app: { registerExtension() {} } };
    vm.runInNewContext(source("synvow_cancel_poll"), ctx);
    const inputs = ["audio_path_1", "audio_path_2", "video_path"].map((name, link) => ({ name, link }));
    const widgets = [{ name: "model", value: "seed-audio-1.5" }, { name: "audio_mode", value: "音频分轨" }];
    ctx.bindWidgetOptions({ type: "SynVowDoubaoAudio", inputs, widgets });
    assert.equal(inputs[0].label, undefined);
    assert.equal(inputs[1].label, "audio_path_2（停用）");
    widgets[1].value = "多模态参考";
    widgets[1].callback();
    assert.equal(inputs[1].label, "audio_path_2");
    assert.equal(inputs[2].label, "video_path");
    assert.deepEqual(inputs.map(s => s.link), [0, 1, 2]);
});
