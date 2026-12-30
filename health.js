// General information only. Each entry: symptoms (keys), precautions, food, exercise, medicines, warning signs.
const SYM = {thirst:"Very thirsty",urine:"Frequent urination",blur:"Blurred vision",tired:"Tiredness",headache:"Headache",dizzy:"Dizziness",pale:"Pale skin",breath:"Breathlessness",fever:"Fever",cough:"Cough",sneeze:"Runny nose / sneezing",throat:"Sore throat",body:"Body or joint pain",rash:"Rash",nausea:"Nausea",light:"Light sensitivity",burn:"Heartburn / acidity",wheeze:"Wheezing"};
const HEALTH = [
 {n:"Diabetes",s:["thirst","urine","blur","tired"],p:"Test blood sugar, check feet daily, get yearly eye and kidney checks.",f:"Vegetables, dal, whole grains, nuts. Cut sugary drinks and refined flour.",e:"Brisk walk about 30 minutes, 5 days a week, plus light strength work.",m:"Doctors commonly use metformin or insulin. Prescription only.",w:"Confusion, fruity breath, fainting or very high or low sugar."},
 {n:"High blood pressure",s:["headache","dizzy","blur"],p:"Often silent, so measure it regularly. Avoid tobacco and limit alcohol.",f:"Fruit, vegetables, low-fat dairy. Less salt, pickles and packaged snacks.",e:"Walking, cycling or swimming; ask a doctor before heavy lifting.",m:"Doctors may prescribe amlodipine or telmisartan. Prescription only.",w:"Chest pain, severe headache, weakness on one side or vision loss."},
 {n:"Anaemia",s:["tired","pale","dizzy","breath"],p:"Get a haemoglobin test to find the cause.",f:"Spinach, jaggery in moderation, legumes, eggs or meat, with vitamin C foods.",e:"Gentle walking or yoga until energy improves.",m:"Iron or folic acid supplements, only after a test confirms the need.",w:"Fainting, chest pain, black stools or heavy bleeding."},
 {n:"Common cold or flu",s:["sneeze","throat","cough","fever","body"],p:"Rest, wash hands, cover coughs.",f:"Warm fluids, soups, fruit.",e:"Rest while feverish; return to activity gradually.",m:"Paracetamol for fever, saline drops or gargles. Antibiotics do not treat viruses.",w:"Breathing difficulty, or fever lasting more than 3 days."},
 {n:"Dengue (possible)",s:["fever","body","headache","rash","nausea"],p:"See a doctor and get tested. Prevent mosquito bites and remove standing water.",f:"Plenty of fluids such as ORS, coconut water and soups.",e:"Complete rest. No workouts.",m:"Paracetamol only, as directed. Avoid ibuprofen and aspirin: they raise bleeding risk.",w:"Belly pain, repeated vomiting, bleeding or drowsiness."},
 {n:"Migraine",s:["headache","nausea","light"],p:"Keep regular sleep and meals; note your triggers.",f:"Regular meals and water. Limit foods that trigger you.",e:"Regular moderate activity between attacks.",m:"Paracetamol or ibuprofen if safe for you; doctors may prescribe triptans.",w:"Sudden worst-ever headache, fever with stiff neck, or weakness."},
 {n:"Acidity",s:["burn","nausea"],p:"Avoid lying down soon after meals.",f:"Smaller meals; less fried, spicy food and caffeine.",e:"Light walk after meals.",m:"Antacids; a doctor may advise omeprazole if it keeps returning.",w:"Chest pain, black stools, weight loss or trouble swallowing."},
 {n:"Asthma",s:["wheeze","breath","cough"],p:"Avoid smoke and dust; keep your inhaler with you.",f:"Balanced diet; avoid known allergy foods.",e:"Warm up first; walking or swimming if controlled.",m:"Reliever and preventer inhalers prescribed by a doctor.",w:"Cannot speak in full sentences or blue lips."}
];
const card = (h, note) => `<details class="card"><summary><strong>${h.n}</strong> ${note}</summary>
<p><b>Symptoms:</b> ${h.s.map(k => SYM[k]).join(", ")}</p><p><b>Precautions:</b> ${h.p}</p><p><b>Food:</b> ${h.f}</p><p><b>Exercise:</b> ${h.e}</p><p><b>Medicines:</b> ${h.m}</p><p class="demo"><b>Get medical help now:</b> ${h.w}</p></details>`;

const chips = document.querySelector("#chips"), out = document.querySelector("#matches"), picked = new Set();
function render() {
  if (!picked.size) { out.innerHTML = "<p class='sub'>All guides:</p>" + HEALTH.map(h => card(h, "")).join(""); return; }
  const hits = HEALTH.map(h => [h, h.s.filter(k => picked.has(k)).length]).filter(x => x[1]).sort((a,b) => b[1]-a[1]).slice(0,3);
  out.innerHTML = "<p class='sub'>Guides that share your symptoms. This is not a diagnosis.</p>" + hits.map(([h,c]) => card(h, `· ${c} of your symptoms`)).join("");
}
Object.entries(SYM).forEach(([k,v]) => {
  const b = document.createElement("button"); b.textContent = v; b.setAttribute("aria-pressed","false");
  b.onclick = () => { const on = !picked.delete(k); if (on) picked.add(k); b.setAttribute("aria-pressed", on); render(); };
  chips.appendChild(b);
});
render();

document.querySelector("#bmiForm").onsubmit = e => {
  e.preventDefault();
  const h = +document.querySelector("#ht").value / 100, w = +document.querySelector("#wt").value, v = w / (h*h);
  const label = v < 18.5 ? "Underweight" : v < 23 ? "Healthy range" : v < 25 ? "Overweight" : "Obese range";
  document.querySelector("#bmiOut").textContent = `BMI ${v.toFixed(1)}: ${label} (Asian Indian adult cut-offs)`;
};
