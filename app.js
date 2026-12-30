const $ = s => document.querySelector(s);
const GRADES = [
  ["No DR", "No visible damage.", "Keep sugar and blood pressure controlled. Get your eyes checked every year."],
  ["Mild", "Tiny bulges (microaneurysms) appear in retinal vessels.", "Follow up with an eye specialist and control blood sugar."],
  ["Moderate", "More vessels are damaged; small bleeds and deposits may show.", "See an eye specialist soon."],
  ["Severe", "Many blocked vessels starve parts of the retina of blood.", "See an eye specialist urgently."],
  ["Proliferative", "Fragile new vessels grow and can bleed, threatening sight.", "See an eye specialist immediately."]
];
const photo = $("#photo"), heat = $("#heat"), result = $("#result");
let session = null, run = 0;

document.querySelectorAll("nav button").forEach(b => b.onclick = () => {
  document.querySelectorAll("nav button,.tab").forEach(e => e.classList.remove("on"));
  b.classList.add("on"); $("#" + b.dataset.tab).classList.add("on");
});

const ready = (async () => {
  try {
    const r = await fetch("model.onnx");
    if (!r.ok) throw 0;
    session = await ort.InferenceSession.create(await r.arrayBuffer());
    $("#status").textContent = "● Model loaded";
  } catch { $("#status").textContent = "○ No trained model yet: quality check and sample walkthrough only"; }
})();

function quality(src) {
  const c = document.createElement("canvas"); c.width = c.height = 512;
  const x = c.getContext("2d"); x.drawImage(src, 0, 0, 512, 512);
  const d = x.getImageData(0, 0, 512, 512).data, g = new Float32Array(512 * 512);
  let mean = 0;
  for (let i = 0; i < g.length; i++) { g[i] = .299*d[4*i] + .587*d[4*i+1] + .114*d[4*i+2]; mean += g[i]; }
  mean /= g.length;
  let s = 0, s2 = 0, n = 0;
  for (let y = 1; y < 511; y++) for (let k = 1; k < 511; k++) {
    const i = y*512 + k, v = g[i-1] + g[i+1] + g[i-512] + g[i+512] - 4*g[i];
    s += v; s2 += v*v; n++;
  }
  const issues = [];
  if (mean < 30) issues.push("too dark");
  if (mean > 220) issues.push("too bright");
  if (s2/n - (s/n)**2 < 15) issues.push("too blurry");
  return issues;
}

async function infer(src, hide) {
  const c = document.createElement("canvas"); c.width = c.height = 224;
  const x = c.getContext("2d"); x.drawImage(src, 0, 0, 224, 224);
  if (hide) { x.fillStyle = "rgb(124,116,104)"; x.fillRect(hide[0], hide[1], 32, 32); }
  const d = x.getImageData(0, 0, 224, 224).data, t = new Float32Array(3*224*224);
  const m = [.485,.456,.406], sd = [.229,.224,.225];
  for (let i = 0; i < 50176; i++) for (let k = 0; k < 3; k++) t[k*50176+i] = (d[4*i+k]/255 - m[k]) / sd[k];
  const out = await session.run({ input: new ort.Tensor("float32", t, [1,3,224,224]) });
  const l = Array.from(out.logits.data), top = Math.max(...l), e = l.map(v => Math.exp(v - top));
  const sum = e.reduce((a,b) => a+b);
  return e.map(v => v/sum);
}

// Occlusion map: hide one patch at a time and see how much the grade's score drops.
async function heatmap(src, k, base, id) {
  const drop = [];
  for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) {
    drop.push(Math.max(0, base - (await infer(src, [x*32, y*32]))[k]));
    if (id !== run) return;
    await new Promise(r => setTimeout(r));
  }
  paint(drop.map(v => v / (Math.max(...drop) || 1)));
}

function paint(v) {
  const s = document.createElement("canvas"); s.width = s.height = 7;
  const x = s.getContext("2d");
  v.forEach((a,i) => { x.fillStyle = `rgba(0,230,255,${a})`; x.fillRect(i%7, Math.floor(i/7), 1, 1); });
  heat.width = photo.width; heat.height = photo.height;
  heat.getContext("2d").drawImage(s, 0, 0, heat.width, heat.height);
  $("#slideWrap").hidden = false;
}
$("#slide").oninput = e => heat.style.opacity = e.target.value / 100;

function step(i, cls) { $("#steps").children[i].className = cls; }

function show(k, probs, demo) {
  result.innerHTML = (demo ? '<p class="demo">SAMPLE WALKTHROUGH: made-up values to show the interface. This is not an analysis.</p>' : "")
    + `<h2 style="color:${k >= 2 ? "var(--bad)" : "var(--ok)"}">Grade ${k}: ${GRADES[k][0]}</h2><p>${GRADES[k][2]}</p>`
    + probs.map((p,i) => `<div class="bar"><span>${GRADES[i][0]}</span><span><i style="width:${p*100}%"></i></span><span>${Math.round(p*100)}%</span></div>`).join("")
    + care(k)
    + '<p><button class="primary" onclick="print()">Save report</button></p>';
}

// Rough colour test: a fundus photo is mostly saturated orange-red. It is not a guarantee.
function looksRetinal(src) {
  const c = document.createElement("canvas"); c.width = c.height = 100;
  const x = c.getContext("2d"); x.drawImage(src, 0, 0, 100, 100);
  const d = x.getImageData(20, 20, 60, 60).data;
  let lit = 0, red = 0;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i+1], b = d[i+2];
    if (r < 30) continue;
    lit++;
    if (r > g * 1.25 && g >= b * .9 && b < r * .6) red++;
  }
  return lit > 1800 && red / lit > .7;
}

const CARE = [
  ["Yearly eye exam and regular blood sugar checks.", "Walking, cycling or swimming, about 150 minutes a week."],
  ["Tighten sugar and blood pressure control; follow your eye doctor's review dates.", "Regular walking or cycling is usually fine."],
  ["Book an eye specialist. Report new floaters or blurring.", "Moderate walking. Ask your doctor before strenuous exercise."],
  ["Urgent specialist visit. Do not delay.", "Avoid heavy lifting, straining and contact sports until a doctor clears you."],
  ["Immediate specialist care. Sudden vision loss is an emergency.", "Avoid heavy lifting, straining and jarring exercise until a doctor clears you."]
];
const care = k => `<p><b>Precautions:</b> ${CARE[k][0]}</p>
<p><b>Food:</b> Vegetables, dal, whole grains and nuts; limit sugary drinks, sweets and refined flour.</p>
<p><b>Exercise:</b> ${CARE[k][1]}</p>
<p><b>Treatment:</b> Only a doctor can decide. Options include sugar and BP medicines, eye injections (anti-VEGF) or laser.</p>`;

async function analyse(src, w, h, isSample, fromCamera, force) {
  const id = ++run;
  if (src === photo) { const c = document.createElement("canvas"); c.width = w; c.height = h; c.getContext("2d").drawImage(photo, 0, 0); src = c; }
  const scale = Math.min(1, 700 / Math.max(w,h));
  photo.width = w*scale; photo.height = h*scale;
  photo.getContext("2d").drawImage(src, 0, 0, photo.width, photo.height);
  heat.width = photo.width; heat.height = photo.height;
  $("#slideWrap").hidden = true; $("#work").hidden = false; $("#steps").hidden = false;
  [0,1,2].forEach(i => step(i, ""));
  result.textContent = "Analysing…"; step(0, "now");
  await ready;
  if (id !== run) return;
  const issues = quality(photo);
  if (issues.length && !isSample) {
    step(0, "fail");
    result.innerHTML = `<h2>Please retake the photo</h2><p>It looks ${issues.join(" and ")}.</p>`;
    return;
  }
  if (!isSample && !force && !looksRetinal(photo)) {
    step(0, "fail");
    result.innerHTML = "<h2>This does not look like a retina photo</h2><p>No grade given. A normal photo of the eye cannot show the retina.</p>";
    if (!fromCamera) {
      const b = document.createElement("button");
      b.textContent = "It is a real fundus photo: analyse anyway";
      b.onclick = () => analyse(photo, photo.width, photo.height, false, false, true);
      result.appendChild(b);
    }
    return;
  }
  step(0, "done");
  if (isSample) {
    step(1, "done"); step(2, "done");
    show(2, [.06,.14,.62,.13,.05], true);
    paint(Array.from({length:49}, (_,i) => Math.max(0, 1 - Math.hypot(i%7 - 4, Math.floor(i/7) - 2) / 2)));
    return;
  }
  if (!session) { result.innerHTML = "<h2>Quality check passed</h2><p>Grading needs a trained model. See the README.</p>"; return; }
  step(1, "now");
  try {
    const p = await infer(photo), k = p.indexOf(Math.max(...p));
    if (id !== run) return;
    show(k, p, false); step(1, "done"); step(2, "now");
    await heatmap(photo, k, p[k], id);
    if (id === run) step(2, "done");
  } catch { result.textContent = "Something went wrong while analysing. Please try another photo."; }
}

async function load(file) {
  if (!file) return;
  try { const b = await createImageBitmap(file); analyse(b, b.width, b.height, false); }
  catch { $("#work").hidden = false; result.textContent = "That file could not be read. Use a JPG or PNG."; }
}
$("#file").onchange = e => { load(e.target.files[0]); e.target.value = ""; };
const drop = $("#drop");
drop.ondragover = e => { e.preventDefault(); drop.classList.add("over"); };
drop.ondragleave = () => drop.classList.remove("over");
drop.ondrop = e => { e.preventDefault(); drop.classList.remove("over"); load(e.dataTransfer.files[0]); };

$("#sample").onclick = () => {
  const c = document.createElement("canvas"); c.width = c.height = 600;
  const x = c.getContext("2d"); x.fillStyle = "#000"; x.fillRect(0,0,600,600);
  const g = x.createRadialGradient(300,300,40,300,300,280); g.addColorStop(0,"#d96a2b"); g.addColorStop(1,"#6e1f10");
  x.fillStyle = g; x.beginPath(); x.arc(300,300,280,0,7); x.fill();
  x.strokeStyle = "#7d1612"; x.lineCap = "round";
  for (let i = 0; i < 9; i++) { const a = i*.7; x.lineWidth = 3 + i%3*2; x.beginPath(); x.moveTo(170,300);
    x.quadraticCurveTo(170+140*Math.cos(a), 300+200*Math.sin(a), 320+200*Math.cos(a), 300+230*Math.sin(a)); x.stroke(); }
  x.fillStyle = "#ffd58a"; x.beginPath(); x.arc(170,300,38,0,7); x.fill();
  x.fillStyle = "#4a0c08"; [[390,200],[420,230],[360,180],[405,170]].forEach(([a,b]) => { x.beginPath(); x.arc(a,b,6,0,7); x.fill(); });
  analyse(c, 600, 600, true);
};

function info() {
  const k = +$("#grade").value;
  $("#gradeInfo").innerHTML = `<h2>Grade ${k}: ${GRADES[k][0]}</h2><p>${GRADES[k][1]}</p><p><strong>Next step:</strong> ${GRADES[k][2]}</p>`;
}
$("#grade").oninput = info; info();

const QUIZ = [
  ["Can diabetic retinopathy start without any symptoms?", ["Yes","No"], 0, "Early stages often go unnoticed, which is why screening matters."],
  ["What damages the retina in this disease?", ["Reading in dim light","Long-term high blood sugar","Screen time"], 1, "High sugar harms the small blood vessels."],
  ["How often should most people with diabetes get an eye exam?", ["Only if vision blurs","Every 10 years","About once a year"], 2, "Your doctor may advise a different interval."]
];
let n = 0, score = 0;
function quiz() {
  const box = $("#q");
  if (n === QUIZ.length) {
    box.innerHTML = `<h2>You scored ${score}/${QUIZ.length}</h2><button class="primary">Play again</button>`;
    box.querySelector("button").onclick = () => { n = score = 0; quiz(); };
    return;
  }
  const [q, opts, ans, why] = QUIZ[n];
  box.innerHTML = `<p>Question ${n+1} of ${QUIZ.length}</p><h3>${q}</h3>` + opts.map(o => `<button class="opt">${o}</button>`).join("");
  box.querySelectorAll(".opt").forEach((b,i,all) => b.onclick = () => {
    all.forEach(a => a.disabled = true); all[ans].classList.add("right");
    if (i === ans) score++; else b.classList.add("wrong");
    box.insertAdjacentHTML("beforeend", `<p>${why}</p><button class="primary">Next</button>`);
    box.lastChild.onclick = () => { n++; quiz(); };
  });
}
quiz();

const video = $("#video");
let stream = null;
function stopCam() { stream?.getTracks().forEach(t => t.stop()); stream = null; $("#camBox").hidden = true; }
$("#camBtn").onclick = async () => {
  if (stream) return;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } } });
    video.srcObject = stream; $("#camBox").hidden = false;
  } catch { $("#work").hidden = false; result.textContent = "Camera unavailable. Allow camera access, or upload a photo instead."; }
};
$("#camStop").onclick = stopCam;
$("#snap").onclick = () => {
  const w = video.videoWidth, h = video.videoHeight;
  if (!w) return;
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  c.getContext("2d").drawImage(video, 0, 0);
  stopCam(); analyse(c, w, h, false, true);
};
