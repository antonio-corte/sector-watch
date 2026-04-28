import {
  Presentation,
  PresentationFile,
  column,
  fixed,
  fill,
  grid,
  grow,
  hug,
  image,
  panel,
  row,
  shape,
  text,
  wrap
} from "@oai/artifact-tool";
import fs from "node:fs/promises";
import path from "node:path";

const W = 1920;
const H = 1080;
const outDir = new URL("../output/", import.meta.url);
const scratchDir = new URL("../scratch/", import.meta.url);
const previewDir = new URL("../scratch/previews/", import.meta.url);
const layoutDir = new URL("../scratch/layouts/", import.meta.url);
const shotDir = new URL("../scratch/mvp-shots/", import.meta.url);

const C = {
  ink: "#142033",
  navy: "#152638",
  blue: "#2563EB",
  cyan: "#23B6C8",
  mint: "#33C48D",
  amber: "#F2B84B",
  coral: "#E85D75",
  cream: "#F7F3EA",
  paper: "#FFFFFF",
  slate: "#6B7C93",
  line: "#B7C6D9",
  soft: "#E9EEF5",
  soft2: "#F6F8FB"
};

const FONT = {
  display: "Aptos Display",
  body: "Aptos",
  mono: "Aptos Mono"
};

function bg(slide, color = C.paper) {
  slide.compose(shape({ name: "background", fill: color, line: { fill: color, width: 0 }, width: fill, height: fill }), {
    frame: { left: 0, top: 0, width: W, height: H },
    baseUnit: 8
  });
}

function put(slide, node, frame) {
  slide.compose(node, { frame, baseUnit: 8 });
}

function txt(value, opts = {}) {
  return text(value, {
    name: opts.name,
    width: opts.width ?? fill,
    height: opts.height ?? hug,
    style: {
      fontFamily: opts.font ?? FONT.body,
      fontSize: opts.size ?? 34,
      bold: opts.bold ?? false,
      color: opts.color ?? C.ink,
      align: opts.align ?? "left",
      lineSpacing: opts.lineSpacing,
      italic: opts.italic
    }
  });
}

function rect(slide, frame, fillColor, lineColor = fillColor, radius = 0, name = "shape") {
  put(slide, shape({
    name,
    fill: fillColor,
    line: { fill: lineColor, width: lineColor === "none" ? 0 : 2 },
    borderRadius: radius,
    width: fill,
    height: fill
  }), frame);
}

function title(slide, kicker, headline, sub = "") {
  put(slide, column({ width: fill, height: hug, gap: 18 }, [
    txt(kicker.toUpperCase(), { size: 20, bold: true, color: C.blue, font: FONT.mono }),
    txt(headline, { name: "slide-title", size: 62, bold: true, font: FONT.display, width: wrap(1180), lineSpacing: 0.9 }),
    sub ? txt(sub, { name: "subtitle", size: 26, color: C.slate, width: wrap(1080) }) : txt("", { size: 1 })
  ]), { left: 120, top: 82, width: 1280, height: 220 });
}

function note(slide, body) {
  slide.speakerNotes.text = body.trim();
}

function chip(label, color = C.ink, fillColor = C.soft2) {
  return panel({
    fill: fillColor,
    line: { fill: color, width: 2 },
    borderRadius: "rounded-full",
    padding: { x: 22, y: 12 },
    width: hug,
    height: hug
  }, txt(label, { size: 22, bold: true, color, width: hug }));
}

function fixedChip(label, color = C.ink, fillColor = C.soft2) {
  return panel({
    fill: fillColor,
    line: { fill: color, width: 2 },
    borderRadius: "rounded-full",
    padding: { x: 22, y: 12 },
    width: fixed(290),
    height: fixed(62)
  }, txt(label, { size: 22, bold: true, color, width: fixed(242), align: "center" }));
}

function smallNode(label, sub, color = C.blue) {
  return panel({
    fill: "#FFFFFF",
    line: { fill: color, width: 3 },
    borderRadius: "rounded-lg",
    padding: { x: 26, y: 20 },
    width: fill,
    height: fixed(112)
  }, column({ gap: 8, width: fill }, [
    txt(label, { size: 28, bold: true, color: C.ink }),
    sub ? txt(sub, { size: 18, color: C.slate, width: fill }) : txt("", { size: 1 })
  ]));
}

function numberBadge(num, label, color) {
  return column({ width: fixed(270), height: hug, gap: 10, align: "start" }, [
    txt(num, { size: 92, bold: true, color, font: FONT.display, width: fixed(270) }),
    txt(label, { size: 23, color: C.ink, bold: true, width: fixed(260) })
  ]);
}

function addCover(p) {
  const slide = p.slides.add();
  bg(slide, C.cream);
  rect(slide, { left: 0, top: 0, width: 620, height: H }, C.ink);
  rect(slide, { left: 620, top: 0, width: 34, height: H }, C.cyan);
  put(slide, txt("SPEC-\nDRIVEN\nAI DEV", {
    size: 112,
    bold: true,
    color: C.paper,
    font: FONT.display,
    width: fixed(440),
    lineSpacing: 0.8
  }), { left: 96, top: 132, width: 480, height: 420 });
  put(slide, txt("How I learned to keep AI useful, bounded, and valuable", {
    name: "cover-subtitle",
    size: 48,
    bold: true,
    color: C.ink,
    font: FONT.display,
    width: wrap(870),
    lineSpacing: 0.95
  }), { left: 760, top: 260, width: 930, height: 220 });
  put(slide, row({ gap: 18, width: hug }, [
    chip("personal journey", C.ink, C.paper),
    chip("MVP experiment", C.ink, C.paper),
    chip("15 min", C.ink, C.paper)
  ]), { left: 760, top: 540, width: 780, height: 80 });
  rect(slide, { left: 760, top: 740, width: 690, height: 6 }, C.blue);
  put(slide, txt("Codex was the tool. The lesson was the operating model.", {
    size: 28,
    color: C.slate,
    width: wrap(720)
  }), { left: 760, top: 774, width: 780, height: 70 });
  note(slide, `
Open by framing this as a personal experiment, not a technical architecture review. The point is not that one specific tool is magic. The point is that AI-assisted development became useful when I treated it as a managed delivery model with clear objectives, specs, tests, and human validation.
  `);
}

function addRoadProblem(p) {
  const slide = p.slides.add();
  bg(slide, C.paper);
  title(slide, "the road problem", "AI cannot choose the path if we have not defined the destination.");
  rect(slide, { left: 148, top: 430, width: 1624, height: 8 }, C.line);
  rect(slide, { left: 151, top: 352, width: 8, height: 160 }, C.line);
  rect(slide, { left: 885, top: 352, width: 8, height: 160 }, C.line);
  rect(slide, { left: 1764, top: 352, width: 8, height: 160 }, C.line);
  put(slide, txt("?", { size: 144, bold: true, color: C.coral, align: "center", font: FONT.display }), { left: 96, top: 520, width: 140, height: 150 });
  put(slide, txt("Prompt", { size: 36, bold: true, color: C.ink, align: "center" }), { left: 52, top: 680, width: 230, height: 60 });
  put(slide, txt("Spec", { size: 36, bold: true, color: C.blue, align: "center" }), { left: 795, top: 680, width: 190, height: 60 });
  put(slide, txt("Product", { size: 36, bold: true, color: C.mint, align: "center" }), { left: 1660, top: 680, width: 210, height: 60 });
  put(slide, txt("\"Which way I ought to go from here?\"\n\"That depends a good deal on where you want to get to.\"", {
    size: 38,
    italic: true,
    color: C.ink,
    width: wrap(980),
    lineSpacing: 1.05
  }), { left: 470, top: 520, width: 1000, height: 180 });
  put(slide, txt("Lewis Carroll, Alice's Adventures in Wonderland", {
    size: 20,
    color: C.slate,
    width: wrap(520)
  }), { left: 470, top: 720, width: 620, height: 42 });
  note(slide, `
This is the mental model I want the audience to remember. A prompt is not a destination. If I cannot explain what good looks like, the AI will still produce something, but it may not produce value. Spec-driven development is how I gave the tool a destination and constraints before asking it to move.
  `);
}

function addFirstInstinct(p) {
  const slide = p.slides.add();
  bg(slide, C.soft2);
  title(slide, "my first instinct", "I tried the tempting path: one big autonomous loop.");
  put(slide, grid({ columns: [fixed(520), fixed(230), fixed(520)], columnGap: 70, width: hug, height: hug, alignItems: "center" }, [
    smallNode("One giant ask", "Tell AI to generate the app", C.coral),
    txt("→", { size: 88, bold: true, color: C.slate, align: "center", width: fixed(230) }),
    smallNode("Lots of output", "But more drift to inspect", C.coral)
  ]), { left: 300, top: 410, width: 1390, height: 140 });
  put(slide, row({ gap: 22, width: hug }, [
    chip("fast", C.coral, "#FFF4F6"),
    chip("impressive", C.coral, "#FFF4F6"),
    chip("hard to steer", C.coral, "#FFF4F6"),
    chip("harder to trust", C.coral, "#FFF4F6")
  ]), { left: 420, top: 650, width: 1080, height: 80 });
  put(slide, txt("The lesson was not \"AI failed.\" The lesson was \"I had not given it an operating model.\"", {
    size: 34,
    color: C.ink,
    bold: true,
    width: wrap(980),
    align: "center"
  }), { left: 470, top: 810, width: 980, height: 110 });
  note(slide, `
I started from the place many people start: can I make AI iterate its way into a full app? That sounded faster, but it created a lot of review burden. The output could be impressive while still missing intent, overbuilding, or making choices that were hard to evaluate.
  `);
}

function addBetterPath(p) {
  const slide = p.slides.add();
  bg(slide, C.paper);
  title(slide, "before / after", "Before: AI as a prompt machine. After: AI as a managed delivery system.");
  put(slide, grid({ columns: [fixed(720), fixed(720)], columnGap: 120, width: hug, height: hug }, [
    column({ gap: 28, width: fill }, [
      txt("BEFORE", { size: 24, bold: true, color: C.coral, font: FONT.mono }),
      txt("Prompt → output → inspect everything", { size: 44, bold: true, color: C.ink, width: fill }),
      rectNode("Drift risk", C.coral),
      rectNode("False confidence", C.coral),
      rectNode("More validation pain", C.coral)
    ]),
    column({ gap: 28, width: fill }, [
      txt("AFTER", { size: 24, bold: true, color: C.blue, font: FONT.mono }),
      txt("Spec → slice → test → validate", { size: 44, bold: true, color: C.ink, width: fill }),
      rectNode("Clear objective", C.blue),
      rectNode("Bounded change", C.blue),
      rectNode("Human decision gate", C.blue)
    ])
  ]), { left: 180, top: 370, width: 1560, height: 520 });
  note(slide, `
This is the simple before-and-after. Prompting is useful, but prompting by itself asks AI for output. The better model gives it a destination, a scoped task, and a validation gate. That is what made the work feel less like gambling and more like delivery.
  `);
}

function rectNode(label, color) {
  return panel({
    fill: "#FFFFFF",
    line: { fill: color, width: 2 },
    borderRadius: "rounded-lg",
    padding: { x: 24, y: 16 },
    width: fill,
    height: fixed(70)
  }, txt(label, { size: 25, bold: true, color: C.ink }));
}

function addGuardrails(p) {
  const slide = p.slides.add();
  bg(slide, C.ink);
  title(slide, "the guardrails", "Specs turned intent into boundaries the AI could follow.");
  put(slide, txt("Specs turned intent into boundaries the AI could follow.", {
    name: "dark-title",
    size: 62,
    bold: true,
    color: C.paper,
    font: FONT.display,
    width: wrap(1180),
    lineSpacing: 0.92
  }), { left: 120, top: 112, width: 1250, height: 160 });
  const docs = [
    ["01", "Locked decisions", C.cyan],
    ["00", "Product spec", C.mint],
    ["02", "Gameplay rules", C.amber],
    ["03", "UI / UX spec", C.blue],
    ["04", "Content system", C.coral],
    ["06", "Acceptance criteria", "#A78BFA"]
  ];
  docs.forEach(([num, label, color], i) => {
    const x = 220 + i * 100;
    const y = 380 + i * 78;
    rect(slide, { left: x, top: y, width: 1040, height: 92 }, color, color, 0, `doc-${num}`);
    put(slide, txt(num, { size: 28, bold: true, color: C.ink, font: FONT.mono, align: "center" }), { left: x + 24, top: y + 27, width: 70, height: 44 });
    put(slide, txt(label, { size: 32, bold: true, color: C.ink }), { left: x + 116, top: y + 27, width: 760, height: 44 });
  });
  put(slide, txt("Not documentation as theater.\nDocumentation as control.", {
    size: 38,
    bold: true,
    color: C.paper,
    width: wrap(450),
    lineSpacing: 1.03
  }), { left: 1280, top: 285, width: 470, height: 140 });
  note(slide, `
The spec pack mattered because it made the AI less likely to invent product direction. Locked decisions came first, then product goals, gameplay rules, UI expectations, content rules, and acceptance criteria. The documents were not bureaucracy. They were the control system.
  `);
}

function addAssistantOrg(p) {
  const slide = p.slides.add();
  bg(slide, C.paper);
  title(slide, "codex setup", "I treated Codex like a team of specialist assistants, not one generic chatbot.");
  put(slide, panel({
    fill: C.ink,
    line: { fill: C.ink, width: 0 },
    borderRadius: "rounded-lg",
    padding: { x: 34, y: 26 },
    width: fixed(580),
    height: fixed(120)
  }, column({ gap: 6, width: fill }, [
    txt("Human Product Owner", { size: 34, bold: true, color: C.paper }),
    txt("objective • priority • judgment • validation", { size: 20, color: "#BFD1E5", width: fill })
  ])), { left: 670, top: 320, width: 580, height: 120 });
  rect(slide, { left: 954, top: 444, width: 8, height: 90 }, C.line);
  put(slide, grid({ columns: [fixed(340), fixed(340), fixed(340), fixed(340)], columnGap: 36, rowGap: 30, width: hug }, [
    smallNode("Spec triage", "find the right source of truth", C.blue),
    smallNode("Backlog runner", "one reviewable unit at a time", C.mint),
    smallNode("Rule tests", "deterministic behavior checks", C.amber),
    smallNode("Content validation", "YAML, tags, schemas", C.coral),
    smallNode("Asset workflow", "manifest-based assets", C.cyan),
    smallNode("Phaser slice", "small game UI/runtime changes", "#A78BFA"),
    smallNode("Smoke testing", "playtest and release checks", C.ink),
    smallNode("Acceptance check", "map behavior back to criteria", C.blue)
  ]), { left: 206, top: 545, width: 1508, height: 280 });
  note(slide, `
This is the visual I would use to explain the setup. Codex had access to project-specific instructions and skills: spec triage, backlog item execution, content validation, gameplay rule testing, asset workflow, Phaser slices, release smoke tests, and acceptance checks. The human still sits above the system. The assistants help execute and verify.
  `);
}

function addDeliveryLoop(p) {
  const slide = p.slides.add();
  bg(slide, C.soft2);
  title(slide, "delivery loop", "The work became smaller, safer, and easier to validate.");
  const steps = [
    ["1", "Read specs", C.blue],
    ["2", "Plan slice", C.cyan],
    ["3", "Implement", C.mint],
    ["4", "Run checks", C.amber],
    ["5", "Human validate", C.coral],
    ["6", "Resolve issues", "#A78BFA"]
  ];
  steps.forEach(([n, label, color], i) => {
    const x = 170 + i * 285;
    rect(slide, { left: x, top: 460, width: 150, height: 150 }, color, color, 75, `step-${n}`);
    put(slide, txt(n, { size: 64, bold: true, color: C.paper, align: "center", font: FONT.display }), { left: x, top: 494, width: 150, height: 74 });
    put(slide, txt(label, { size: 28, bold: true, color: C.ink, align: "center", width: fixed(220) }), { left: x - 35, top: 650, width: 220, height: 74 });
    if (i < steps.length - 1) rect(slide, { left: x + 166, top: 532, width: 85, height: 6 }, C.line);
  });
  put(slide, txt("One backlog item = one reviewable unit of work", {
    size: 38,
    bold: true,
    color: C.ink,
    align: "center"
  }), { left: 450, top: 820, width: 1020, height: 60 });
  note(slide, `
The MVP backlog says Codex should not build the entire game at once. Each task reads specs, proposes a short plan, implements a small useful vertical slice, runs checks, summarizes files, and lists what the Product Owner must validate. That loop is the real operating model.
  `);
}

function addEvidence(p) {
  const slide = p.slides.add();
  bg(slide, C.paper);
  title(slide, "proof layer", "The process produced working software, not just convincing text.");
  const gameplay = path.join(shotDir.pathname, "gameplay.png");
  put(slide, image({ path: gameplay, fit: "cover", alt: "Dispatch MVP gameplay screen", contentType: "image/png" }), {
    left: 120, top: 330, width: 1040, height: 585
  });
  put(slide, column({ gap: 26, width: fill }, [
    numberBadge("48", "runtime scenarios loaded", C.blue),
    numberBadge("14", "rule/system test files", C.mint),
    numberBadge("6", "MVP heroes defined", C.amber)
  ]), { left: 1260, top: 330, width: 360, height: 560 });
  put(slide, txt("The game was the excuse. The capability was the experiment.", {
    size: 30,
    bold: true,
    color: C.ink,
    width: wrap(780)
  }), { left: 120, top: 940, width: 860, height: 58 });
  note(slide, `
The game itself is not the strategic point. It was a useful excuse to stress the workflow because games expose state, timing, UI, rules, content, and validation issues quickly. The evidence I would show here is a live-looking screen, the scenario count, the test footprint, and the six-hero content model.
  `);
}

function addRiskControls(p) {
  const slide = p.slides.add();
  bg(slide, C.ink);
  put(slide, txt("Risk needs a control system.", {
    name: "slide-title",
    size: 70,
    bold: true,
    color: C.paper,
    font: FONT.display
  }), { left: 120, top: 90, width: 1080, height: 92 });
  put(slide, txt("AI did not remove the need for judgment. It increased the importance of explicit judgment.", {
    size: 28,
    color: "#C8D6E5",
    width: wrap(1040)
  }), { left: 120, top: 190, width: 1120, height: 60 });
  const risks = [
    ["Drift from intent", "locked decisions + PO validation"],
    ["Invented mechanics", "spec source-of-truth order"],
    ["Overbuilding", "one backlog item at a time"],
    ["Hidden bugs", "deterministic rule tests"],
    ["False confidence", "acceptance criteria + manual validation"],
    ["Hard-to-review code", "small reviewable units"]
  ];
  put(slide, grid({ columns: [fixed(560), fixed(70), fixed(720)], columnGap: 26, rowGap: 22, width: hug }, risks.flatMap(([risk, control], i) => [
    panel({ fill: "#22364B", line: { fill: "#405A73", width: 2 }, borderRadius: "rounded-lg", padding: { x: 24, y: 16 }, width: fill, height: fixed(70) }, txt(risk, { size: 25, bold: true, color: C.paper })),
    txt("→", { size: 38, bold: true, color: [C.blue, C.cyan, C.mint, C.amber, C.coral, "#A78BFA"][i], align: "center", width: fixed(70) }),
    panel({ fill: "#F8FAFC", line: { fill: "#F8FAFC", width: 0 }, borderRadius: "rounded-lg", padding: { x: 24, y: 16 }, width: fill, height: fixed(70) }, txt(control, { size: 25, bold: true, color: C.ink }))
  ])), { left: 230, top: 345, width: 1380, height: 540 });
  note(slide, `
This is the cautionary message. AI is super useful, but it can drift, invent, overbuild, and sound confident while being wrong. The answer is not to ban it. The answer is to pair it with controls: specs, backlog boundaries, tests, acceptance criteria, and manual validation.
  `);
}

function addHumanLoop(p) {
  const slide = p.slides.add();
  bg(slide, C.paper);
  title(slide, "human in the loop", "AI amplifies accountable people.");
  rect(slide, { left: 650, top: 320, width: 620, height: 620 }, "#F2F6FB", "#F2F6FB", 310);
  rect(slide, { left: 760, top: 430, width: 400, height: 400 }, C.ink, C.ink, 200);
  put(slide, txt("HUMAN\nJUDGMENT", {
    size: 56,
    bold: true,
    color: C.paper,
    align: "center",
    font: FONT.display,
    width: fixed(360),
    lineSpacing: 0.86
  }), { left: 780, top: 548, width: 360, height: 150 });
  const items = [
    ["Define objectives", 300, 390, C.blue],
    ["Prioritize work", 1245, 390, C.cyan],
    ["Validate", 1290, 740, C.mint],
    ["Judge tradeoffs", 280, 740, C.amber],
    ["Stop drift", 780, 890, C.coral]
  ];
  items.forEach(([label, x, y, color]) => {
    put(slide, fixedChip(label, color, "#FFFFFF"), { left: x, top: y, width: 300, height: 70 });
  });
  note(slide, `
This is where I would say directly: this is not a story about replacing humans. It is a story about amplifying people who can define the objective, prioritize the work, validate outcomes, judge tradeoffs, and stop the system when it heads somewhere unhelpful.
  `);
}

function addAccessAsk(p) {
  const slide = p.slides.add();
  bg(slide, C.soft2);
  title(slide, "what this needs", "Prompt-only AI is useful. Delivery work needs agentic development tools.");
  put(slide, grid({ columns: [fixed(460), fixed(460), fixed(460)], columnGap: 70, width: hug }, [
    accessNode("Codebase context", "Tools need enough context to reason across specs, source, tests, and assets.", C.blue),
    accessNode("Higher models", "More capable models matter when work requires planning, code review, and tradeoffs.", C.mint),
    accessNode("Larger token limits", "Real delivery work exceeds chat-sized snippets very quickly.", C.amber)
  ]), { left: 200, top: 405, width: 1520, height: 300 });
  put(slide, txt("Recommendation: explore enterprise procurement for agentic AI development tools, with governance and clear human validation gates.", {
    size: 36,
    bold: true,
    color: C.ink,
    width: wrap(1260),
    align: "center"
  }), { left: 330, top: 805, width: 1260, height: 120 });
  note(slide, `
Keep the ask diplomatic. Chat-first tools are helpful, but serious development needs tools connected to the codebase, tests, and project context. The recommendation is enterprise procurement for agentic AI development tools, access to stronger models, and enough token/context capacity to work with real projects.
  `);
}

function accessNode(head, body, color) {
  return column({ gap: 18, width: fill, height: hug }, [
    rectOnly(color),
    txt(head, { size: 32, bold: true, color: C.ink, width: fill }),
    txt(body, { size: 23, color: C.slate, width: fill })
  ]);
}

function rectOnly(color) {
  return shape({ fill: color, line: { fill: color, width: 0 }, borderRadius: "rounded-lg", width: fixed(100), height: fixed(14) });
}

function addLesson(p) {
  const slide = p.slides.add();
  bg(slide, C.cream);
  put(slide, txt("The real shift", {
    size: 24,
    bold: true,
    color: C.blue,
    font: FONT.mono
  }), { left: 120, top: 110, width: 500, height: 40 });
  put(slide, txt("From asking AI for an app", {
    size: 72,
    bold: true,
    color: C.slate,
    font: FONT.display,
    width: wrap(780)
  }), { left: 180, top: 280, width: 800, height: 170 });
  put(slide, txt("to operating AI through a delivery model", {
    size: 72,
    bold: true,
    color: C.ink,
    font: FONT.display,
    width: wrap(860),
    lineSpacing: 0.95
  }), { left: 880, top: 540, width: 880, height: 210 });
  rect(slide, { left: 760, top: 220, width: 8, height: 660 }, C.blue);
  put(slide, txt("Structure beats magic prompts.", {
    size: 38,
    bold: true,
    color: C.blue,
    align: "center"
  }), { left: 560, top: 905, width: 800, height: 60 });
  note(slide, `
This is the close before questions. My biggest learning was that going from one prompt to a full app is not realistic for valuable work. Structure, process, and iteration beat magic prompts. The value is not only in using AI. It is in learning how to operate it responsibly.
  `);
}

function addAppendix(p) {
  const slide = p.slides.add();
  bg(slide, C.paper);
  title(slide, "appendix", "What sat behind the story.");
  put(slide, grid({ columns: [fixed(440), fixed(440), fixed(440)], columnGap: 60, rowGap: 38, width: hug }, [
    smallNode("Spec pack", "locked decisions, product, rules, UI, content, acceptance", C.blue),
    smallNode("Backlog", "milestones and reviewable vertical slices", C.mint),
    smallNode("Validation", "tests, content checks, manual PO review", C.amber),
    smallNode("Runtime", "Phaser + Vite desktop web MVP", C.cyan),
    smallNode("Content", "YAML source → runtime JSON", C.coral),
    smallNode("Artifacts", "screens, notes, and lessons learned", "#A78BFA")
  ]), { left: 240, top: 360, width: 1440, height: 330 });
  put(slide, txt("Use this slide only if the room wants more detail.", {
    size: 30,
    color: C.slate,
    align: "center",
    width: fill
  }), { left: 480, top: 835, width: 960, height: 60 });
  note(slide, `
This can be used as an optional leave-behind or Q&A slide. It names the actual categories behind the operating model without forcing the live presentation to become wordy.
  `);
}

async function saveBlob(blob, filePath) {
  const bytes = Buffer.from(await blob.arrayBuffer());
  await fs.writeFile(filePath, bytes);
}

async function hydrateLocalImages(presentation) {
  const requests = presentation.getPendingImageHydrationRequests();
  const hydrated = [];
  for (const request of requests) {
    if (!request.uri || !request.uri.startsWith("/")) continue;
    hydrated.push({
      assetId: request.assetId,
      contentType: request.contentType || "image/png",
      data: await fs.readFile(request.uri)
    });
  }
  if (hydrated.length > 0) {
    presentation.hydrateImageAssets(hydrated);
  }
}

const p = Presentation.create({ slideSize: { width: W, height: H } });

addCover(p);
addRoadProblem(p);
addFirstInstinct(p);
addBetterPath(p);
addGuardrails(p);
addAssistantOrg(p);
addDeliveryLoop(p);
addEvidence(p);
addRiskControls(p);
addHumanLoop(p);
addAccessAsk(p);
addLesson(p);
addAppendix(p);

await hydrateLocalImages(p);

await fs.mkdir(outDir, { recursive: true });
await fs.mkdir(previewDir, { recursive: true });
await fs.mkdir(layoutDir, { recursive: true });

const pptx = await PresentationFile.exportPptx(p);
await pptx.save(path.join(outDir.pathname, "output.pptx"));

for (let i = 0; i < p.slides.count; i++) {
  const slide = p.slides.getItem(i);
  const png = await slide.export({ format: "png" });
  await saveBlob(png, path.join(previewDir.pathname, `slide-${String(i + 1).padStart(2, "0")}.png`));
  const layout = await slide.export({ format: "layout" });
  await fs.writeFile(path.join(layoutDir.pathname, `slide-${String(i + 1).padStart(2, "0")}.json`), JSON.stringify(layout, null, 2));
}

await fs.writeFile(path.join(scratchDir.pathname, "deck-summary.json"), JSON.stringify({
  title: "Spec-Driven AI Dev: How I Learned to Keep AI Useful, Bounded, and Valuable",
  slides: p.slides.count,
  pptx: path.join(outDir.pathname, "output.pptx"),
  previews: previewDir.pathname
}, null, 2));

console.log(`Exported ${p.slides.count} slides to ${path.join(outDir.pathname, "output.pptx")}`);
