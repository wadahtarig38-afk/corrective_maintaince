/* مجسم مصدر التغذية (Power Supply / SMPS) ثلاثي الأبعاد — Ultrasound، المجموعة 15
   تصميم تعليمي عام (Generic SMPS) وليس لجهاز أو شركة محددة، والمواضع والأشكال توضيحية فقط.
   يُحمَّل عند اختيار "Power Supply Maintenance" ويُزال عند اختيار جزء آخر.
   نفس واجهة transducer3d.js: mount(container) / unmount().  مكتبة Three.js من importmap في index.html. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createFanSim } from './fansim.js';

let app = null;
export function mount(container, opts) { if (!app) app = build(container, opts); }   /* opts.fanFault: Corrective Maintenance - cooling fan overheating scenario */
export function unmount() { if (app) { app.destroy(); app = null; } }

/* ======================================================================
   المحتوى التعليمي — 16 مكوّناً (الترتيب = مسار القدرة)
   ====================================================================== */
const COMPS = [
 { id: "inlet", n: "AC Input Connector", ar: "مدخل التيار المتردد", hv: true, c: 0xffa23c,
   def: "A panel-mounted connector (often an IEC inlet) that brings mains AC into the power supply. It normally has line, neutral and protective-earth contacts.",
   fn: "Connects the power cord to the unit and bonds the metal chassis to protective earth so a fault current flows to earth instead of through the user.",
   wp: "Metal contacts inside an insulated body mate with the cord socket. The earth contact is arranged to connect first when plugging in and disconnect last when unplugging.",
   int: "Feeds the fuse and then the MOV and EMI filter. Its earth terminal is bonded to the chassis, heatsinks and the filter's Y-capacitor return.",
   faults: "Burnt or discoloured contacts from poor contact pressure, cracked housing, loose cord retention, broken earth connection, intermittent power when the cord is moved.",
   maint: "Unplug and confirm isolation first. Inspect for heat marks and cracks, check cord strain relief and plug grip, verify earth continuity with a suitable meter, and replace a damaged inlet or cord.",
   arT: "هو مقبس دخول الكهرباء المتردد من الشبكة إلى جهاز التغذية، ويحتوي عادةً على أطراف الخط والمحايد والأرضي. وظيفته توصيل التيار بأمان وربط هيكل الجهاز بالأرضي. من أعطاله الشائعة احتراق الأطراف أو ارتخاؤها وانقطاع توصيل الأرضي." },
 { id: "fuse", n: "Fuse", ar: "المصهر (الفيوز)", hv: true, c: 0xe8d08a,
   def: "A sacrificial protective device whose thin conductor melts when current exceeds its rating for too long.",
   fn: "Disconnects the unit from the mains during a serious fault (for example a shorted rectifier, bus capacitor or MOSFET) to prevent fire and further damage.",
   wp: "Current heats the fuse element. Normal current is carried safely, but an overcurrent melts the element and opens the circuit. Slow-blow types tolerate the brief inrush at switch-on.",
   int: "Sits right after the inlet and before the MOV, EMI filter and bridge. It usually blows because something downstream failed short.",
   faults: "Blown element (dark or broken wire), loose fuse holder, wrong type fitted. A blown fuse is a symptom: the cause must be found before replacing it.",
   maint: "Isolate and discharge first. Check continuity with a meter. Replace only with the exact type and rating given in the service manual and never bridge a fuse. After a blown fuse, test the bridge, bus capacitors and MOSFETs for shorts before powering up.",
   arT: "المصهر عنصر حماية يحتوي سلكاً رفيعاً ينصهر عند مرور تيار زائد فيقطع الدائرة ويمنع الحريق وتلف الأجزاء. احتراقه عَرَضٌ لعطل آخر، لذلك يجب معرفة السبب أولاً، ولا يُستبدل إلا بنفس النوع والقيمة المذكورة في دليل الصيانة." },
 { id: "mov", n: "MOV Protection (Varistor)", ar: "حماية الجهد الزائد (MOV)", hv: true, c: 0x3d7ae0,
   def: "A Metal Oxide Varistor: a voltage-dependent resistor, usually a coloured disc, that clamps voltage spikes.",
   fn: "Protects the supply against surges and spikes on the mains line, such as those caused by lightning or switching of large loads.",
   wp: "At normal voltage its resistance is very high. When the voltage rises above its clamp level the resistance drops sharply and the surge current is diverted away from the circuit. Repeated surges slowly wear it out.",
   int: "Connected across line and neutral after the fuse. If it fails short, the fuse opens. It works together with the EMI filter to protect the bridge and bus capacitors.",
   faults: "Cracked, burnt or blistered disc; a short-circuit failure that blows the fuse; reduced clamping ability after many surges, which shows no visible sign.",
   maint: "With the unit isolated, inspect for cracks, discolouration and burn marks on the disc and nearby board. Replace with the same type. If the fuse blows repeatedly, check the MOV. Recommend surge protection at the installation if the mains is poor.",
   arT: "المقاومة المتغيرة بالجهد (MOV) تمتص الارتفاعات المفاجئة في الجهد القادمة من الشبكة وتحمي بقية الدائرة. عند الجهد الطبيعي تكون مقاومتها عالية، وعند الارتفاع تنخفض فتحوّل التيار الزائد بعيداً. قد تتلف بعد صدمات متكررة وتسبب احتراق المصهر." },
 { id: "emi", n: "EMI Filter", ar: "مرشح التشويش الكهرومغناطيسي", hv: true, c: 0xe39b2e,
   def: "A network of a common-mode choke, X capacitors and Y capacitors that filters electrical noise on the mains input.",
   fn: "Stops high-frequency switching noise produced inside the supply from travelling back onto the mains, and reduces mains noise entering the equipment.",
   wp: "The choke has high impedance to common-mode noise but passes the mains current. X capacitors shunt differential noise between line and neutral. Y capacitors shunt common-mode noise to earth.",
   int: "Sits between the MOV/fuse and the bridge rectifier and relies on a good earth from the inlet. Its Y capacitors also contribute to the earth leakage current, which matters in medical equipment.",
   faults: "Open or shorted X capacitor (blown fuse, interference lines or noise on the image), cracked solder joints on the choke, increased leakage current, tripping of earth-leakage protection.",
   maint: "Inspect solder joints and the choke winding. Replace capacitors only with safety-rated types (X/Y class) of the specified value. Include leakage-current measurement in the routine electrical safety test according to local procedure.",
   arT: "مرشح التشويش يتكون من ملف خانق ومكثفات من نوع X و Y. يمنع الضجيج الناتج عن التبديل السريع داخل الجهاز من الخروج إلى الشبكة، ويقلل دخول الضجيج إلى الجهاز. تلفه قد يسبب خطوطاً أو تشويشاً في صورة الأشعة فوق الصوتية أو زيادة في تيار التسريب." },
 { id: "bridge", n: "Bridge Rectifier", ar: "قنطرة التقويم", hv: true, c: 0x3a3f4a,
   def: "Four diodes, in one package or separate, arranged as a bridge to convert AC into pulsating DC.",
   fn: "Performs full-wave rectification: both halves of the AC mains wave are turned into the same polarity.",
   wp: "Diodes conduct in diagonal pairs on alternate half-cycles, so current always flows through the load in one direction. The result is a pulsating DC that the bus capacitors then smooth.",
   int: "Takes filtered AC from the EMI filter and feeds the DC bus capacitors. It is often bolted to a heatsink. A shorted bus capacitor can destroy it.",
   faults: "Shorted diode (fuse blows), open diode (low DC voltage, hum and heavy ripple), overheating from poor contact with the heatsink.",
   maint: "With power off and the bus discharged, test each diode with the meter diode range. Check the heatsink mounting and thermal compound. Replace the whole bridge if any section is faulty.",
   arT: "تحوّل قنطرة التقويم التيار المتردد إلى تيار مستمر نابض باستخدام أربعة دايودات تعمل بالتناوب. بعدها تقوم مكثفات الناقل بتنعيم الجهد. أعطالها: دايود مقصور يحرق المصهر، أو دايود مفتوح يسبب جهداً منخفضاً وطنيناً." },
 { id: "dcbus", n: "DC Bus Capacitors", ar: "مكثفات ناقل التيار المستمر", hv: true, c: 0x1f3f8a,
   def: "Large electrolytic capacitors that store energy on the high-voltage DC bus after rectification.",
   fn: "Smooth the rectified voltage and supply energy to the converter between the rectifier peaks and during short mains dips.",
   wp: "They charge to near the peak voltage when the rectifier conducts, then discharge into the switching stage between peaks, keeping the bus voltage nearly constant.",
   int: "Located between the bridge and the primary MOSFETs and transformer. They carry high ripple current; a rising ESR makes the MOSFETs and controller work harder and run hotter.",
   faults: "Bulging top or leaking electrolyte, high ESR, low capacitance, causing ripple, hum, restarts or shutdown under load. They can keep a dangerous charge long after power-off.",
   maint: "Always isolate the unit, wait, and discharge the bus with a proper discharge tool, then confirm with a meter before touching anything. Test with a capacitance/ESR meter and replace aged capacitors as a matched set.",
   arT: "مكثفات كبيرة تخزّن الطاقة بعد التقويم وتنعّم الجهد المستمر العالي وتغذّي دائرة التبديل بين القمم. عند تقادمها يزداد الطنين والتموج وقد يتوقف الجهاز. تنبيه: قد تبقى مشحونة بعد الفصل، لذا يجب تفريغها وقياس الجهد قبل لمس أي جزء." },
 { id: "mosfet", n: "Switching MOSFETs", ar: "ترانزستورات التبديل (MOSFET)", hv: true, c: 0x2c3038,
   def: "Power transistors that act as very fast electronic switches on the primary side.",
   fn: "Chop the DC bus voltage into high-frequency pulses that drive the transformer primary.",
   wp: "A gate signal from the PWM controller turns each MOSFET fully on or fully off many thousands of times per second. Because it is either on (low voltage drop) or off (no current), little power is wasted as heat.",
   int: "Driven by the PWM controller through the gate drive. Their load is the transformer primary. They are mounted on the primary heatsink and their current is sensed for overcurrent protection.",
   faults: "Shorted drain-source (fuse blows), damaged gate, overheating from poor heatsink contact or fan failure. They often fail together with gate resistors or the PWM controller.",
   maint: "Test unpowered for shorts. Replace the gate resistors and related damaged parts together. Refit with the correct insulator and thermal compound. Follow the service manual procedure for first power-up after repair.",
   arT: "هي مفاتيح إلكترونية سريعة تقطّع جهد الناقل المستمر إلى نبضات عالية التردد تغذي ملف المحوّل الابتدائي، وتُتحكَّم بها من دائرة PWM. من أعطالها القصر الذي يحرق المصهر والسخونة الزائدة بسبب ضعف التبريد. يجب فحص الأجزاء المرتبطة بها قبل التشغيل." },
 { id: "pwm", n: "PWM Controller", ar: "متحكم تعديل عرض النبضة (PWM)", hv: false, c: 0x23a07a,
   def: "An integrated circuit that generates the switching pulses and regulates the output voltage.",
   fn: "Sets the duty cycle (pulse width) of the gate signal to keep the output stable as load and input voltage change. It also provides soft-start and protection shutdown.",
   wp: "It compares the feedback signal from the secondary with an internal reference. Wider pulses raise the output and narrower pulses lower it. Protection inputs (current, over-voltage, temperature) can stop the pulses.",
   int: "Receives feedback through the optocoupler, drives the MOSFET gates, reads the primary current-sense signal, and after start-up is usually powered from an auxiliary winding.",
   faults: "No start-up (missing start voltage), hiccup or chirping restart cycles, unstable output, shutdown after a short time, damage following a MOSFET failure.",
   maint: "Check start-up and supply-pin voltage following the service manual and safe-isolation rules. Inspect start-up resistors and gate resistors. Replace only with the specified part.",
   arT: "هو الدماغ الذي يولّد نبضات التبديل ويضبط عرضها للحفاظ على جهد الخرج ثابتاً. يقارن إشارة التغذية الراجعة بمرجع داخلي، فيوسّع النبضة لرفع الخرج أو يضيّقها لخفضه، ويوقف النبضات عند حدوث حماية. من أعطاله عدم الإقلاع أو إعادة التشغيل المتكررة." },
 { id: "xfmr", n: "High-Frequency Transformer", ar: "المحوّل عالي التردد", hv: true, c: 0xb87333,
   def: "A transformer wound on a ferrite core that works at the switching frequency instead of the mains frequency.",
   fn: "Provides galvanic isolation between the mains-connected primary and the secondary, and steps the voltage to the levels the equipment needs.",
   wp: "Switching pulses in the primary create a changing magnetic flux in the ferrite core. This induces a voltage in the secondary windings in proportion to the turns ratio. The high frequency allows a small, light core.",
   int: "Driven by the MOSFETs and feeds the secondary rectifiers. An auxiliary winding often powers the PWM controller and feedback circuits.",
   faults: "Open or shorted winding, cracked core, insulation breakdown, overheating, audible whine or buzzing, no or low output.",
   maint: "Inspect for discolouration, burnt smell and cracks. Compare winding resistance with a known-good unit. Replace the complete transformer and never alter its insulation or spacing.",
   arT: "محوّل ملفوف على قلب فريت يعمل بتردد التبديل العالي، ولذلك يكون صغيراً وخفيفاً. يعزل الجهة المتصلة بالشبكة عن جهة الخرج ويحوّل الجهد إلى القيم المطلوبة. من أعطاله انقطاع الملفات أو تقصيرها أو سماع طنين وسخونة زائدة." },
 { id: "secrect", n: "Secondary Rectifiers", ar: "مقوّمات الجهة الثانوية", hv: false, c: 0x6c7480,
   def: "Fast-recovery or Schottky diodes (often a dual diode in a TO-220 style package) on the secondary side.",
   fn: "Convert the high-frequency AC from the transformer secondary into pulsating DC.",
   wp: "Diodes conduct in one direction only. Schottky types have a low forward voltage drop and switch quickly, which reduces losses at high frequency.",
   int: "Receive pulses from the secondary winding and feed the output inductors. They are mounted on the secondary heatsink and usually have a snubber network across them.",
   faults: "Shorted diode (output collapses, MOSFET and transformer overloaded), open diode (low output and high ripple), overheating.",
   maint: "Test the diodes unpowered with the meter diode range. Check heatsink mounting and thermal compound. Replace with the same type and inspect the snubber parts.",
   arT: "دايودات سريعة تقوّم الجهد عالي التردد القادم من الملف الثانوي للمحوّل إلى تيار مستمر نابض. تتميّز بانخفاض هبوط الجهد وسرعة التبديل. عند قصرها ينهار الخرج، وعند ارتفاع حرارتها يجب فحص التبريد." },
 { id: "inductor", n: "Output Inductors", ar: "ملفات الخرج", hv: false, c: 0xd9d2b0,
   def: "Coils wound on powder-iron or ferrite cores in the output filter stage.",
   fn: "Smooth the pulsed current from the rectifiers and store energy between pulses.",
   wp: "An inductor opposes sudden changes of current. It stores energy in its magnetic field while a pulse arrives and releases it between pulses, which with the output capacitors gives smooth DC with low ripple.",
   int: "Placed between the secondary rectifiers and the output capacitors, forming an LC filter. Together they determine the output ripple.",
   faults: "Overheating, discoloured core, open or shorted turns, buzzing; the result is high ripple or low output voltage under load.",
   maint: "Inspect for heat damage and solder joint cracks, measure resistance and compare with a good unit, and replace if damaged.",
   arT: "ملفات حول قلب مغناطيسي تنعّم التيار النابض القادم من المقوّمات وتخزن الطاقة بين النبضات. مع مكثفات الخرج تكوّن مرشحاً يقلل التموج. من أعطالها السخونة والاحتراق والطنين وزيادة التموج." },
 { id: "outcap", n: "Output Capacitors", ar: "مكثفات الخرج", hv: false, c: 0x2e8b57,
   def: "Low-ESR electrolytic capacitors on each DC output rail.",
   fn: "Filter the remaining ripple, supply sudden load current demands, and keep the output rails stable.",
   wp: "With the inductor they form a low-pass filter. They charge and discharge to hold the voltage steady when the load current changes.",
   int: "Located after the inductors and before the output connector. The feedback circuit senses the output here. Aged capacitors raise the ripple that reaches the ultrasound electronics.",
   faults: "Bulging, leaking, high ESR, which gives ripple and noise, unstable rails, random resets of the system, and noise or artefacts on the image.",
   maint: "Check visually, measure ripple with an oscilloscope if available, test with an ESR meter, and replace aged capacitors with the same low-ESR type. Discharge before working.",
   arT: "مكثفات منخفضة المقاومة الداخلية على خطوط الجهد المستمر الخارجة. تزيل ما تبقى من التموج وتغذي الحمل عند تغيره المفاجئ. تقادمها يسبب ضجيجاً في الصورة وإعادة تشغيل عشوائية للنظام، ويجب استبدالها بنفس النوع." },
 { id: "heatsink", n: "Heatsinks", ar: "المشتتات الحرارية", hv: false, c: 0x9aa3ad,
   def: "Finned aluminium blocks that spread and remove heat from the power semiconductors.",
   fn: "Keep the MOSFETs, bridge rectifier and secondary rectifiers within a safe temperature.",
   wp: "Heat conducts from the device tab into the aluminium through thermal paste or a pad, then is released to the air over the large fin area, helped by the fan airflow.",
   int: "Works together with the cooling fan. Semiconductors may be electrically insulated from it with pads. Poor cooling raises temperature and can trigger thermal protection.",
   faults: "Dust-clogged fins, loose mounting screw, dried thermal paste, bent fins, which leads to overheating, shutdown and early semiconductor failure.",
   maint: "Clean dust with a soft brush or low-pressure air with the unit isolated. Check the mounting screws, and renew thermal paste and insulating pads whenever a device is replaced.",
   arT: "كتل ألومنيوم ذات زعانف تسحب الحرارة من القطع القدرة (الترانزستورات والدايودات) وتطلقها إلى الهواء بمساعدة المروحة. الغبار أو ضعف المعجون الحراري يسبب ارتفاع الحرارة وتوقف الجهاز، لذلك يجب تنظيفها وفحص التثبيت." },
 { id: "fan", n: "Cooling Fan", ar: "مروحة التبريد", hv: false, c: 0x4a5560,
   def: "A small axial DC fan that moves air through the power supply enclosure.",
   fn: "Pulls cool air over the heatsinks and components and exhausts the hot air through vents.",
   wp: "A DC motor turns the blades, creating airflow. Some fans change speed with temperature or report their speed through a tachometer signal.",
   int: "Powered from a low-voltage output rail and cools the heatsinks. A stopped fan quickly leads to overheating and thermal shutdown.",
   faults: "Noisy bearings, slow or stopped rotation, blocked vents, fan-fail alarm, thermal shutdown.",
   maint: "Clean the fan and vents, check rotation, noise and the supply voltage at the fan connector, and replace with the same size and airflow direction.",
   arT: "مروحة صغيرة تعمل بالتيار المستمر تدفع الهواء فوق المشتتات الحرارية وتخرج الهواء الساخن. إذا توقفت أو أصدرت ضجيجاً ترتفع الحرارة ويتوقف الجهاز. الصيانة: تنظيف الغبار وفحص الدوران والجهد واستبدالها بنفس المقاس واتجاه الهواء." },
 { id: "feedback", n: "Feedback & Protection Circuits", ar: "دوائر التغذية الراجعة والحماية", hv: false, c: 0x39c6d8,
   def: "A small group of parts: a voltage divider, a shunt reference regulator, an optocoupler and sense elements (current sense, over-voltage and temperature sensing).",
   fn: "Monitor the output and tell the PWM controller how to correct it, and shut the supply down when voltage, current or temperature are abnormal.",
   wp: "The output voltage is divided down and compared with a reference. The error drives an optocoupler LED, and the light crosses the isolation barrier to the primary-side PWM controller, which adjusts the duty cycle. Protection thresholds stop the switching when exceeded.",
   int: "Connects the secondary output to the primary PWM controller across the isolation barrier. A thermistor near the heatsink may report temperature to the protection logic.",
   faults: "Aged optocoupler (unstable or too-high output), open divider resistor (over-voltage risk), false trips, hiccup mode, output too high or too low.",
   maint: "Measure the output voltage at the connector and compare it with the nominal value in the service manual. Inspect resistors and solder joints. Replace the optocoupler and reference together if suspected. Never bypass a protection circuit.",
   arT: "تقيس هذه الدوائر جهد الخرج وتُبلغ متحكم PWM بالتصحيح عبر عازل ضوئي (Optocoupler) يعبر حاجز العزل، كما توقف التغذية عند ارتفاع الجهد أو التيار أو الحرارة. من أعطالها خرج مرتفع أو منخفض أو فصل متكرر. يُمنع تجاوز دوائر الحماية." },
 { id: "outconn", n: "Output Connectors", ar: "موصلات الخرج", hv: false, c: 0x34a853,
   def: "The terminal block or connector that delivers the regulated DC rails to the rest of the ultrasound system.",
   fn: "Carries the DC outputs to the system boards and may also carry control signals such as remote on/off or power-good.",
   wp: "Screw or crimp contacts clamp the wires; several pins share the current and ground pins return it. Good contact pressure keeps the voltage drop low.",
   int: "Receives the filtered output from the output capacitors and connects to the machine's main electronics. Poor contacts cause voltage drops and resets.",
   faults: "Burnt or discoloured pins, loose screws, corroded contacts, high contact resistance with a voltage drop, intermittent resets or no power to a board.",
   maint: "Power off and inspect for heat marks, tighten screws, clean contacts, replace any connector or harness that shows heat damage, and measure the voltage under load.",
   arT: "هي نقاط توصيل الجهد المستمر المنظَّم من الوحدة إلى لوحات الجهاز، وقد تحمل إشارات تحكم. الأطراف المحترقة أو المرتخية تسبب هبوطاً في الجهد وإعادة تشغيل متقطعة. الصيانة: فحص اللون والإحكام وتنظيف الأطراف واستبدال الموصل المتضرر." }
];
const CMAP = Object.fromEntries(COMPS.map((c) => [c.id, c]));

/* مراحل تدفق القدرة (لكل مقطع في المسار الرئيسي) */
const FLOW_NODES = ["inlet", "fuse", "mov", "emi", "bridge", "dcbus", "mosfet", "xfmr", "secrect", "inductor", "outcap", "outconn"];
const COL = { ac: 0xff9a3c, dc: 0xffe14a, hf: 0xc58bff, out: 0x4cff9a, fb: 0x39d5ff };
const SEG_COLOR = [COL.ac, COL.ac, COL.ac, COL.ac, COL.dc, COL.dc, COL.hf, COL.hf, COL.out, COL.out, COL.out];
const SEG_TEXT = [
  "Stage 1 · Mains AC enters through the inlet",
  "Stage 1 · Fuse protects against overcurrent",
  "Stage 1 · MOV clamps surges",
  "Stage 1 · EMI filter removes noise",
  "Stage 2 · Bridge rectifier: AC becomes pulsating DC",
  "Stage 2 · Bus capacitors smooth the high-voltage DC",
  "Stage 3 · MOSFETs chop the DC into high-frequency pulses (PWM controlled)",
  "Stage 4 · Transformer isolates and steps the voltage",
  "Stage 5 · Secondary rectifiers convert pulses to DC",
  "Stage 5 · Inductors smooth the current",
  "Stage 5 · Output capacitors filter the ripple → DC output"
];
const FB_TEXT = "Feedback loop · output sensed → optocoupler → PWM controller adjusts the pulse width";

/* مواضع المكوّنات على اللوحة (x, z) — الاتجاه: من اليسار (دخل AC) إلى اليمين (خرج DC) */
let POS = {
  inlet: [-3.9, -1.2], fuse: [-3.1, -1.75], mov: [-3.0, -0.5], emi: [-2.2, 0.45], bridge: [-2.2, -1.85],
  dcbus: [-0.95, -0.8], mosfet: [0.0, -1.85], pwm: [0.0, 0.95], xfmr: [1.2, -0.4], secrect: [2.5, -1.85],
  inductor: [2.7, -0.5], outcap: [3.1, 0.9], heatsink: [0, 0], fan: [1.1, 1.65], feedback: [2.15, 1.45], outconn: [3.85, -0.15]
};
const GLOW_IDS = new Set([...FLOW_NODES, "pwm", "feedback"]);
const ANCHOR_Y = 0.4;     /* ارتفاع نقطة التوصيل لكل مكوّن */

/* ======================================================================
   بناء المشهد
   ====================================================================== */
function build(container, opts) {
  const FAN = !!(opts && opts.fanFault);
  POS.fan = FAN ? [1.1, 2.42] : [1.1, 1.65];
  const hint = container.querySelector("#viewerHint");
  container.classList.add("has-3d", "has-tx");
  if (hint) hint.textContent = FAN ? "Overheating: click the cooling fan to inspect it. Drag to rotate, scroll or pinch to zoom." : "Generic educational SMPS. Drag to rotate, scroll or pinch to zoom, tap a component to learn about it.";

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x2a3846, 1.1));
  const dl = new THREE.DirectionalLight(0xffffff, 1.5); dl.position.set(4, 8, 5); scene.add(dl);
  const dl2 = new THREE.DirectionalLight(0x9cc9ff, 0.6); dl2.position.set(-5, 4, -4); scene.add(dl2);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  container.appendChild(renderer.domElement);
  const dom = renderer.domElement;

  const CAM0 = { pos: new THREE.Vector3(5.8, 6.6, 8.6), tgt: new THREE.Vector3(0, 0.3, 0) };
  if (FAN) { CAM0.pos.set(2.2, 4.2, 10.4); CAM0.tgt.set(0.4, 0.3, 1.8); }
  camera.position.copy(CAM0.pos);
  const controls = new OrbitControls(camera, dom);
  controls.target.copy(CAM0.tgt);
  controls.enablePan = false; controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.minDistance = 2.5; controls.maxDistance = 24;
  controls.update();
  const goalTgt = CAM0.tgt.clone();

  /* ---------- أدوات الأشكال ---------- */
  const mats = [];                                   /* كل المواد القابلة للتوهج: {m, base, id} */
  let cur = null, cache = null;
  function M(color, o = {}) {
    const key = color + "|" + (o.r ?? 0.5) + "|" + (o.m ?? 0.25) + "|" + (o.o ?? 1);
    if (cache.has(key)) return cache.get(key);
    const m = new THREE.MeshStandardMaterial({
      color, roughness: o.r ?? 0.5, metalness: o.m ?? 0.25,
      transparent: (o.o ?? 1) < 1, opacity: o.o ?? 1, depthWrite: (o.o ?? 1) >= 1
    });
    mats.push({ m, base: o.o ?? 1, id: cur });
    cache.set(key, m);
    return m;
  }
  const box = (w, h, d, mt, x = 0, y = 0, z = 0) => { const s = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mt); s.position.set(x, y, z); return s; };
  const cyl = (rt, rb, h, mt, x = 0, y = 0, z = 0, seg = 28) => { const s = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mt); s.position.set(x, y, z); return s; };
  const tor = (R, t, mt, x, y, z, seg = 36) => { const s = new THREE.Mesh(new THREE.TorusGeometry(R, t, 12, seg), mt); s.position.set(x, y, z); return s; };

  const COPPER = 0xc77b3a, TIN = 0xc9ced4, BLACK = 0x15181d;

  /* لفّات حول حلقة (Toroid) أفقية */
  function wraps(g, R, tube, y, n, mt, thick = 0.028) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = new THREE.Mesh(new THREE.TorusGeometry(tube + 0.02, thick, 6, 14), mt);
      r.position.set(R * Math.cos(a), y, R * Math.sin(a));
      r.rotation.y = -a;
      g.add(r);
    }
  }
  function to220(body, x) {                          /* ترانزستور/دايود بغلاف TO-220 قائم، ظهره نحو -z */
    const g = new THREE.Group();
    g.add(box(0.38, 0.52, 0.16, M(body, { r: 0.6, m: 0.1 }), 0, 0.42, 0));
    g.add(box(0.38, 0.3, 0.03, M(TIN, { r: 0.35, m: 0.8 }), 0, 0.82, -0.065));
    const hole = cyl(0.055, 0.055, 0.05, M(0x333a44), 0, 0.86, -0.065, 14); hole.rotation.x = Math.PI / 2; g.add(hole);
    [-0.12, 0, 0.12].forEach((lx) => g.add(box(0.03, 0.2, 0.015, M(TIN, { r: 0.3, m: 0.9 }), lx, 0.1, 0.0)));
    g.position.x = x; return g;
  }
  function elCap(r, h, sleeve, x, z, stripe = 0xe4e7ea) {
    const g = new THREE.Group();
    g.add(cyl(r, r, h, M(sleeve, { r: 0.45, m: 0.15 }), x, h / 2, z));
    g.add(cyl(r * 0.96, r * 0.96, 0.025, M(0xc4c9cf, { r: 0.3, m: 0.85 }), x, h + 0.012, z));
    const s = box(r * 0.35, h * 0.9, 0.012, M(stripe, { r: 0.6, m: 0 }), x, h / 2, z + r + 0.004);   /* شريط القطبية */
    g.add(s);
    return g;
  }
  function smallBoard(w, d, col = 0x1c6b4a) { return box(w, 0.05, d, M(col, { r: 0.7, m: 0.05 }), 0, 0.075, 0); }
  function resistor(x, z, rot = 0) {
    const g = new THREE.Group();
    g.add(box(0.2, 0.06, 0.07, M(0xd9c7a0, { r: 0.7, m: 0 }), 0, 0.15, 0));
    g.add(box(0.02, 0.065, 0.075, M(0xb83a2a), -0.04, 0.15, 0)); g.add(box(0.02, 0.065, 0.075, M(0x2a54b8), 0.0, 0.15, 0));
    g.add(box(0.02, 0.065, 0.075, M(0xe0b030), 0.045, 0.15, 0));
    g.position.set(x, 0, z); g.rotation.y = rot; return g;
  }
  function dip(x, z, pins, body = 0x14171c) {
    const g = new THREE.Group();
    const w = 0.14 * (pins / 2), d = 0.24;
    g.add(box(w, 0.1, d, M(body, { r: 0.4, m: 0.1 }), 0, 0.2, 0));
    g.add(cyl(0.025, 0.025, 0.012, M(0x555c66), -w / 2 + 0.05, 0.255, -d / 2 + 0.05, 10));
    for (let i = 0; i < pins / 2; i++) {
      const px = -w / 2 + 0.07 + i * 0.14;
      g.add(box(0.035, 0.03, 0.08, M(TIN, { m: 0.9, r: 0.3 }), px, 0.15, d / 2 + 0.03));
      g.add(box(0.035, 0.03, 0.08, M(TIN, { m: 0.9, r: 0.3 }), px, 0.15, -d / 2 - 0.03));
    }
    g.position.set(x, 0, z); return g;
  }

  /* ---------- بناة المكوّنات (أصل المجموعة عند سطح اللوحة y=0) ---------- */
  const B = {};
  B.inlet = (g) => {
    g.add(box(0.55, 0.62, 0.95, M(0x262a31, { r: 0.55, m: 0.1 }), 0, 0.36, 0));
    g.add(box(0.1, 0.42, 0.75, M(0x0f1216, { r: 0.8, m: 0 }), -0.26, 0.36, 0));      /* تجويف */
    [-0.22, 0, 0.22].forEach((pz, i) => g.add(box(0.28, i === 1 ? 0.12 : 0.12, 0.05, M(0xd4b24a, { r: 0.3, m: 0.9 }), -0.35, 0.36 + (i === 1 ? 0.1 : 0), pz)));
    g.add(box(0.06, 0.9, 1.3, M(0x7d8791, { r: 0.4, m: 0.6 }), 0.0 - 0.28, 0.36, 0));  /* لوحة التثبيت */
  };
  B.fuse = (g) => {
    g.add(box(0.95, 0.07, 0.34, M(0x3a2f26, { r: 0.7, m: 0 }), 0, 0.09, 0));
    [-0.42, 0.42].forEach((x) => { g.add(box(0.1, 0.3, 0.26, M(0xcfa95a, { r: 0.3, m: 0.85 }), x, 0.26, 0)); });
    const t = cyl(0.11, 0.11, 0.74, M(0xcfe8ff, { r: 0.1, m: 0, o: 0.45 }), 0, 0.3, 0, 20); t.rotation.z = Math.PI / 2; g.add(t);
    const w = cyl(0.012, 0.012, 0.72, M(0xe8e0b0, { m: 0.8, r: 0.3 }), 0, 0.3, 0, 8); w.rotation.z = Math.PI / 2; g.add(w);
    [-0.34, 0.34].forEach((x) => { const c = cyl(0.115, 0.115, 0.08, M(0xc4c9cf, { m: 0.85, r: 0.3 }), x, 0.3, 0, 20); c.rotation.z = Math.PI / 2; g.add(c); });
  };
  B.mov = (g) => {
    const d = cyl(0.3, 0.3, 0.1, M(0x2f6fd0, { r: 0.4, m: 0.05 }), 0, 0.55, 0, 36); d.rotation.x = Math.PI / 2; g.add(d);
    const e = cyl(0.22, 0.22, 0.104, M(0x4a8bf0, { r: 0.4, m: 0.05 }), 0, 0.55, 0, 36); e.rotation.x = Math.PI / 2; g.add(e);
    [-0.12, 0.12].forEach((x) => g.add(cyl(0.016, 0.016, 0.3, M(TIN, { m: 0.9, r: 0.3 }), x, 0.15, 0, 8)));
  };
  B.emi = (g) => {
    g.add(box(2.1, 0.04, 0.95, M(0x1c5a3c, { r: 0.7, m: 0.05 }), 0, 0.02, 0));
    const R = 0.34, y = 0.32;
    g.add(tor(R, 0.14, M(0x5a606a, { r: 0.6, m: 0.2 }), 0, y, 0)); g.children[g.children.length - 1].rotation.x = Math.PI / 2;
    wraps(g, R, 0.14, y, 9, M(COPPER, { m: 0.8, r: 0.35 }));
    g.children.slice(-9).forEach((r) => { r.position.y = y; });
    [-0.78, 0.78].forEach((x, i) => {
      g.add(box(0.5, 0.36, 0.22, M(0xe0a030, { r: 0.45, m: 0.05 }), x, 0.2, 0.05));       /* مكثف X */
      g.add(box(0.46, 0.04, 0.2, M(0xf2c35c, { r: 0.5, m: 0 }), x, 0.4, 0.05));
      g.add(cyl(0.09, 0.09, 0.2, M(0x3a8ad0, { r: 0.4, m: 0.1 }), x * 0.5 + (i ? 0.1 : -0.1), 0.13, -0.32));  /* مكثف Y */
    });
  };
  B.bridge = (g) => {
    g.add(box(0.8, 0.82, 0.26, M(0x1b1e24, { r: 0.35, m: 0.15 }), 0, 0.48, 0.0));
    g.add(box(0.74, 0.05, 0.27, M(0x4a505a, { r: 0.4, m: 0.5 }), 0, 0.88, 0));
    const h = cyl(0.07, 0.07, 0.3, M(0x555c66, { m: 0.5 }), 0, 0.5, 0, 14); h.rotation.x = Math.PI / 2; g.add(h);
    [-0.27, -0.09, 0.09, 0.27].forEach((x) => g.add(box(0.04, 0.2, 0.02, M(TIN, { m: 0.9, r: 0.3 }), x, 0.1, 0)));
  };
  B.dcbus = (g) => {
    g.add(elCap(0.33, 1.0, 0x1f3f8a, -0.36, 0));
    g.add(elCap(0.33, 1.0, 0x1f3f8a, 0.36, 0));
  };
  B.mosfet = (g) => { g.add(to220(0x16181c, -0.3)); g.add(to220(0x16181c, 0.3)); };
  B.pwm = (g) => {
    g.add(smallBoard(1.1, 0.8, 0x1f6b4a));
    g.add(dip(0.0, 0.0, 8));
    g.add(resistor(-0.38, 0.22)); g.add(resistor(-0.38, -0.2)); g.add(resistor(0.38, 0.2, Math.PI / 2));
    g.add(box(0.1, 0.12, 0.05, M(0xe0b038, { r: 0.5 }), 0.36, 0.18, -0.2));
    g.add(cyl(0.09, 0.09, 0.22, M(0x1f3f8a, { r: 0.45 }), 0.0, 0.22, 0.28));
  };
  B.xfmr = (g) => {
    const core = M(0x30333b, { r: 0.55, m: 0.25 });
    g.add(box(1.5, 0.14, 1.0, core, 0, 0.14, 0));
    g.add(box(1.5, 0.14, 1.0, core, 0, 0.98, 0));
    [-0.66, 0.66].forEach((x) => g.add(box(0.18, 0.7, 1.0, core, x, 0.56, 0)));
    g.add(cyl(0.12, 0.12, 0.72, core, 0, 0.56, 0, 20));
    g.add(cyl(0.38, 0.38, 0.5, M(COPPER, { r: 0.4, m: 0.7 }), 0, 0.5, 0));
    g.add(cyl(0.4, 0.4, 0.07, M(0xd9822b, { r: 0.7, m: 0 }), 0, 0.5, 0));
    g.add(cyl(0.36, 0.36, 0.16, M(0xb06a2a, { r: 0.4, m: 0.7 }), 0, 0.78, 0));
    for (let i = 0; i < 5; i++) g.add(box(0.04, 0.08, 0.04, M(TIN, { m: 0.9 }), -0.4 + i * 0.2, 0.05, 0.52));
  };
  B.secrect = (g) => { g.add(to220(0x2b3038, -0.3)); g.add(to220(0x2b3038, 0.3)); };
  B.inductor = (g) => {
    [[-0.55, 0], [0.55, 0]].forEach(([x, z]) => {
      const t = tor(0.3, 0.15, M(0xe0d9b8, { r: 0.6, m: 0.1 }), x, 0.24, z); t.rotation.x = Math.PI / 2; g.add(t);
      const sub = new THREE.Group(); sub.position.set(x, 0, z);
      wraps(sub, 0.3, 0.15, 0.24, 16, M(COPPER, { m: 0.8, r: 0.35 }));
      g.add(sub);
    });
  };
  B.outcap = (g) => {
    g.add(elCap(0.23, 0.78, 0x1f2429, 0, -0.32, 0xd9dde0));
    g.add(elCap(0.23, 0.78, 0x1f2429, 0, 0.32, 0xd9dde0));
  };
  B.heatsink = (g) => {
    const al = M(0xa7b0ba, { r: 0.4, m: 0.75 });
    function sink(cx, w, nf) {
      g.add(box(w, 1.05, 0.1, al, cx, 0.6, -2.1));
      for (let i = 0; i < nf; i++) g.add(box(0.045, 1.05, 0.34, al, cx - w / 2 + 0.1 + i * ((w - 0.2) / (nf - 1)), 0.6, -2.32));
    }
    sink(-1.1, 3.35, 14); sink(2.5, 1.5, 7);
  };
  B.fan = (g) => {
    const fr = M(0x2b3038, { r: 0.55, m: 0.2 });
    const s = 1.0, t = 0.12, y = 0.42;
    g.add(box(s, 0.34, t, fr, 0, y, s / 2 - t / 2)); g.add(box(s, 0.34, t, fr, 0, y, -s / 2 + t / 2));
    g.add(box(t, 0.34, s - 2 * t, fr, s / 2 - t / 2, y, 0)); g.add(box(t, 0.34, s - 2 * t, fr, -s / 2 + t / 2, y, 0));
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => g.add(cyl(0.04, 0.04, 0.28, M(TIN, { m: 0.8 }), a * 0.42, 0.15, b * 0.42, 10)));
    const rotor = new THREE.Group(); rotor.position.y = y; rotor.userData.spin = true;
    rotor.add(cyl(0.15, 0.15, 0.3, M(0x15181d, { r: 0.4 }), 0, 0, 0, 24));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const b = box(0.32, 0.015, 0.17, M(0x6f7a86, { r: 0.5, m: 0.2 }), Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3);
      b.rotation.y = -a; b.rotation.x = 0.45; rotor.add(b);
    }
    g.add(rotor); g.userData.rotor = rotor;
  };
  /* full-size 120 mm-class cooling fan, mounted vertically in the front wall (axis = z): 1.9 units square in an 8.5-unit enclosure */
  B.fanBig = (g) => {
    const fr = M(0x23282f, { r: 0.5, m: 0.25 }), metal = M(0xb9c0c8, { r: 0.35, m: 0.85 }), S = 1.9, T = 0.46, holder = new THREE.Group();
    holder.position.y = 0.68; holder.rotation.x = Math.PI / 2; g.add(holder); g.userData.holder = holder;
    const hb = (w, h, d, mt, x, y, z) => { const b = box(w, h, d, mt, x, y, z); holder.add(b); return b; };
    hb(S, T, 0.16, fr, 0, 0, S / 2 - 0.08); hb(S, T, 0.16, fr, 0, 0, -S / 2 + 0.08); hb(0.16, T, S - 0.32, fr, S / 2 - 0.08, 0, 0); hb(0.16, T, S - 0.32, fr, -S / 2 + 0.08, 0, 0);
    const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, T, 48, 1, true), new THREE.MeshStandardMaterial({ color: 0x2c333b, roughness: 0.6, metalness: 0.2, side: THREE.DoubleSide })); holder.add(shroud);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { const sc = cyl(0.065, 0.065, T + 0.06, metal, a * 0.82, 0, b * 0.82, 12); holder.add(sc); });
    const strut = (a) => { const b = box(0.07, 0.12, 0.8, fr, 0, -0.14, 0); const pv = new THREE.Group(); pv.rotation.y = a; b.position.set(0, -0.14, 0.52); pv.add(b); holder.add(pv); };
    [0, 2.094, 4.189].forEach(strut);
    const rotor = new THREE.Group(); rotor.userData.spin = true; holder.add(rotor);
    rotor.add(cyl(0.27, 0.27, 0.34, M(0x14171b, { r: 0.4, m: 0.3 }), 0, 0, 0, 36));
    rotor.add(cyl(0.2, 0.2, 0.02, M(0x3a424c, { r: 0.4, m: 0.6 }), 0, 0.18, 0, 32));
    for (let i = 0; i < 9; i++) {                       /* 9 individual pitched blades */
      const a = (i / 9) * Math.PI * 2, pv = new THREE.Group(); pv.rotation.y = a;
      const bl = box(0.6, 0.03, 0.4, M(0x7b8794, { r: 0.5, m: 0.2 }), 0.58, 0, 0); bl.rotation.x = 0.55; bl.rotation.z = 0.08; pv.add(bl);
      const rib = box(0.5, 0.05, 0.03, M(0x5d6874, { r: 0.5, m: 0.3 }), 0.58, 0.01, 0.17); rib.rotation.x = 0.55; pv.add(rib);
      rotor.add(pv); (g.userData.blades = g.userData.blades || []).push(bl);
    }
    g.userData.rotor = rotor;
    const wire = M(0xc7ccd2, { r: 0.35, m: 0.9 }), y0 = T / 2 + 0.01;          /* protective wire grille on the outside face (one removable group) */
    const grille = new THREE.Group(); holder.add(grille); g.userData.grille = grille;
    [0.22, 0.45, 0.68, 0.88].forEach((r) => { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.014, 6, 56), wire); t.rotation.x = Math.PI / 2; t.position.y = y0; grille.add(t); });
    for (let i = 0; i < 12; i++) { const pv = new THREE.Group(); pv.rotation.y = (i / 12) * Math.PI * 2; const b = box(0.62, 0.02, 0.02, wire, 0.55, y0, 0); pv.add(b); grille.add(pv); }
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { const t = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.02, 6, 20), wire); t.rotation.x = Math.PI / 2; t.position.set(a * 0.82, y0, b * 0.82); grille.add(t); });
    [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([a, b]) => { const r = box(a ? 0.03 : 1.74, 0.02, a ? 1.74 : 0.03, wire, a * 0.87, y0, b * 0.87); grille.add(r); });
    const cable = M(0x15181d, { r: 0.7, m: 0 }); g.add(box(0.05, 0.05, 0.9, cable, 0.9, 0.2, -0.5)); g.add(box(0.14, 0.1, 0.2, M(0xe9e4d6, { r: 0.5 }), 0.9, 0.2, -1.0));
  };
  B.feedback = (g) => {
    g.add(smallBoard(0.95, 0.7, 0x1a5f7a));
    g.add(dip(-0.2, -0.05, 4, 0xe6e8ea));                                   /* optocoupler */
    const t = cyl(0.07, 0.07, 0.2, M(0x16181c, { r: 0.5 }), 0.2, 0.2, -0.1, 14); g.add(t);   /* shunt regulator */
    g.add(resistor(-0.3, 0.25)); g.add(resistor(0.1, 0.25)); g.add(resistor(0.3, 0.2, Math.PI / 2));
    g.add(cyl(0.1, 0.1, 0.05, M(0xd0413a, { r: 0.5 }), 0.3, 0.17, -0.25, 20));  /* thermistor */
  };
  B.outconn = (g) => {
    g.add(box(0.5, 0.5, 1.3, M(0x2f9a4a, { r: 0.55, m: 0.05 }), 0, 0.3, 0));
    for (let i = 0; i < 5; i++) {
      const z = -0.52 + i * 0.26;
      g.add(cyl(0.09, 0.09, 0.05, M(0x1b1e24, { m: 0.6, r: 0.4 }), -0.05, 0.57, z, 18));
      g.add(box(0.12, 0.012, 0.03, M(0x888f98, { m: 0.8 }), -0.05, 0.6, z));
      g.add(box(0.1, 0.24, 0.12, M(0x15181d), 0.28, 0.28, z));                 /* فتحات الأسلاك */
    }
  };

  /* ---------- بناء كل المكوّنات ---------- */
  const comp = {};
  const root = new THREE.Group(); scene.add(root);
  const pickables = [];
  COMPS.forEach((c, i) => {
    cur = c.id; cache = new Map();
    const g = new THREE.Group();
    (FAN && c.id === "fan" ? B.fanBig : B[c.id])(g);
    const p = POS[c.id];
    g.position.set(p[0], 0, p[1]);
    g.traverse((o) => { if (o.isMesh) { o.userData.part = c.id; pickables.push(o); } });
    const ex = new THREE.Vector3(p[0] * 0.28, 0.7 + i * 0.27, p[1] * 0.32);
    if (c.id === "heatsink") ex.set(0, 0.5, -1.1);
    root.add(g);
    comp[c.id] = { g, base: g.position.clone(), ex, anchor: new THREE.Vector3(p[0], ANCHOR_Y, p[1]), glow: 0, glowCol: 0x000000, label: null };
  });
  /* مرجع المكوّن إلى مواده */
  const matsById = {}; mats.forEach((o) => { (matsById[o.id] = matsById[o.id] || []).push(o); });

  /* ---------- اللوحة والقاعدة والأغطية ---------- */
  cur = "_static"; cache = new Map();
  const base = new THREE.Group(); scene.add(base);
  base.add(box(8.5, 0.1, 5.5, M(0x8e98a3, { r: 0.5, m: 0.7 }), 0, -0.2, 0));
  base.add(box(8.0, 0.1, 5.0, M(0x14563a, { r: 0.75, m: 0.05 }), 0, -0.05, 0));
  for (let i = 0; i < 8; i++) {                                                /* قواعد */
    const sx = i % 2 ? 1 : -1, sz = i < 4 ? 1 : -1;
    if (i < 4) base.add(cyl(0.11, 0.11, 0.3, M(0x5c6670, { m: 0.8 }), (i % 2 ? 1 : -1) * 3.75, -0.3, (i < 2 ? 1 : -1) * 2.3, 12));
  }
  /* مسارات النحاس (ديكور خلفي) */
  const traceMat = M(0xb8863a, { r: 0.4, m: 0.7 });
  function boardTrace(x0, z0, x1, z1) {
    const w = Math.abs(x1 - x0) || 0.05, d = Math.abs(z1 - z0) || 0.05;
    base.add(box(w, 0.012, d, traceMat, (x0 + x1) / 2, 0.003, (z0 + z1) / 2));
  }
  { const nodes = FLOW_NODES.map((id) => POS[id]);
    for (let i = 0; i < nodes.length - 1; i++) {
      const a = nodes[i], b = nodes[i + 1];
      boardTrace(a[0], a[1], b[0], a[1]); boardTrace(b[0], a[1], b[0], b[1]);
    } }

  const glassMat = M(0x9fc3dd, { o: 0.13, r: 0.1, m: 0.1 });
  const wallsGroup = new THREE.Group(); scene.add(wallsGroup);
  const WH = 1.75, WY = 0.675;
  wallsGroup.add(box(0.06, WH, 5.5, glassMat, -4.2, WY, 0)); wallsGroup.add(box(0.06, WH, 5.5, glassMat, 4.2, WY, 0));
  wallsGroup.add(box(8.46, WH, 0.06, glassMat, 0, WY, -2.72)); wallsGroup.add(box(8.46, WH, 0.06, glassMat, 0, WY, 2.72));
  wallsGroup.children.forEach((w) => { w.renderOrder = 2; });
  /* مرجع المكوّنات (غير قابلة للاختيار) لا تُضاف إلى pickables */

  /* الغطاء بمفصل في الحافة الخلفية */
  const lidMat = M(0xb9c3cc, { o: 0.4, r: 0.35, m: 0.6 });
  const lidPivot = new THREE.Group(); lidPivot.position.set(0, 1.55, -2.72); scene.add(lidPivot);
  const lid = new THREE.Group(); lidPivot.add(lid);
  lid.add(box(8.46, 0.06, 5.5, lidMat, 0, 0.03, 2.72));
  for (let i = 0; i < 9; i++) lid.add(box(2.2, 0.012, 0.09, M(0x1b2027), (i % 2 ? 1 : -1) * 2.0, 0.066, 0.7 + Math.floor(i / 2) * 0.3));
  [[-4, 0.12], [4, 0.12], [-4, 5.4], [4, 5.4]].forEach(([x, z]) => lid.add(cyl(0.09, 0.09, 0.03, M(0x6d7782, { m: 0.9 }), x, 0.07, z, 10)));
  lid.add(box(0.3, 0.1, 0.5, M(0x6d7782, { m: 0.8 }), -3, 0.02, 0.05));
  (function plate() {
    const cv = document.createElement("canvas"); cv.width = 512; cv.height = 128;
    const x = cv.getContext("2d");
    x.fillStyle = "#f5c518"; x.fillRect(0, 0, 512, 128);
    x.fillStyle = "#111"; x.font = "bold 40px sans-serif"; x.textAlign = "center";
    x.fillText("⚠ HIGH VOLTAGE", 256, 55); x.font = "26px sans-serif"; x.fillText("Generic educational SMPS model", 256, 100);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.55), new THREE.MeshBasicMaterial({ map: tx, transparent: true }));
    m.rotation.x = -Math.PI / 2; m.position.set(0, 0.072, 3.6); lid.add(m);
  })();

  /* ---------- مسار تدفق القدرة ---------- */
  const flowMatLine = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.95 });
  const MAXP = 64;
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(MAXP * 3), 3));
  lineGeo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(MAXP * 3), 3));
  const flowLine = new THREE.Line(lineGeo, flowMatLine); flowLine.frustumCulled = false; flowLine.visible = false; scene.add(flowLine);
  const fbGeo = new THREE.BufferGeometry();
  fbGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(MAXP * 3), 3));
  const fbLine = new THREE.Line(fbGeo, new THREE.LineDashedMaterial({ color: COL.fb, dashSize: 0.15, gapSize: 0.1 })); fbLine.frustumCulled = false; fbLine.visible = false; scene.add(fbLine);

  const pGeo = new THREE.SphereGeometry(0.075, 12, 10);
  const mainP = [], fbP = [];
  for (let i = 0; i < 22; i++) { const s = new THREE.Mesh(pGeo, new THREE.MeshBasicMaterial({ color: 0xffffff })); s.visible = false; scene.add(s); mainP.push(s); }
  for (let i = 0; i < 7; i++) { const s = new THREE.Mesh(pGeo, new THREE.MeshBasicMaterial({ color: COL.fb })); s.visible = false; scene.add(s); fbP.push(s); }

  function nodePos(id, out) { const c = comp[id]; return out.set(c.g.position.x + (c.anchor.x - c.base.x), c.g.position.y + c.anchor.y, c.g.position.z + (c.anchor.z - c.base.z)); }
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
  function buildPath(ids, colors) {                  /* خط منحني قائم الزوايا بين العقد */
    const pts = [], cols = [];
    ids.forEach((id, i) => {
      const p = nodePos(id, new THREE.Vector3());
      if (!i) { pts.push(p); return; }
      const prev = pts[pts.length - 1];
      const c1 = new THREE.Vector3(p.x, prev.y, prev.z);
      const c2 = new THREE.Vector3(p.x, p.y, prev.z);
      [c1, c2, p].forEach((q) => { if (q.distanceTo(pts[pts.length - 1]) > 1e-4) { pts.push(q); cols.push(colors[i - 1]); } });
    });
    const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + pts[i].distanceTo(pts[i - 1]));
    return { pts, cols, len, total: len[len.length - 1] };
  }
  function atPath(P, d, out) {
    d = ((d % P.total) + P.total) % P.total;
    let i = 1; while (i < P.len.length - 1 && P.len[i] < d) i++;
    const t = (d - P.len[i - 1]) / ((P.len[i] - P.len[i - 1]) || 1);
    out.lerpVectors(P.pts[i - 1], P.pts[i], t);
    return i - 1;                                    /* فهرس المقطع الفرعي */
  }

  /* ---------- التسميات ---------- */
  function makeLabel(text) {
    const cv = document.createElement("canvas"); cv.width = 512; cv.height = 96;
    const x = cv.getContext("2d");
    x.fillStyle = "rgba(8,14,20,.85)"; x.strokeStyle = "#2fb8c4"; x.lineWidth = 3;
    x.beginPath(); if (x.roundRect) x.roundRect(4, 8, 504, 80, 18); else x.rect(4, 8, 504, 80); x.fill(); x.stroke();
    x.fillStyle = "#fff"; x.font = "bold 34px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
    x.fillText(text, 256, 48, 480);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthTest: false, transparent: true }));
    s.scale.set(1.9, 0.36, 1); s.renderOrder = 20; s.visible = false; scene.add(s);
    return s;
  }
  COMPS.forEach((c) => { comp[c.id].label = makeLabel(c.n); });

  /* ---------- الحالة ---------- */
  const st = { sel: null, open: false, explode: false, flow: false, labels: false, auto: false, full: false };
  let e = 0, lidA = 0, spin = 0, flowD = 0, caption = "";

  /* ---------- الواجهة ---------- */
  const side = document.createElement("div");
  side.className = "tx-side ps-side";
  side.innerHTML = '<h4>Power supply components</h4><div class="tx-list"></div>';
  container.appendChild(side);
  const listEl = side.querySelector(".tx-list");
  const partBtns = {};
  COMPS.forEach((c, i) => {
    const b = document.createElement("button"); b.type = "button";
    b.innerHTML = "<i></i><span></span>";
    b.querySelector("i").style.background = "#" + c.c.toString(16).padStart(6, "0");
    b.querySelector("span").textContent = (i + 1) + ". " + c.n;
    b.onclick = () => select(st.sel === c.id ? null : c.id);
    listEl.appendChild(b); partBtns[c.id] = b;
  });

  const detail = document.createElement("div");
  detail.className = "ps-detail"; detail.hidden = true;
  container.appendChild(detail);

  const cap = document.createElement("div");
  cap.className = "ps-caption"; cap.hidden = true;
  container.appendChild(cap);

  const ui = document.createElement("div"); ui.className = "us-ui ps-ui";
  const btn = {};
  function mkBtn(key, label, fn) {
    const b = document.createElement("button"); b.type = "button"; b.textContent = label; b.onclick = fn;
    ui.appendChild(b); btn[key] = b; return b;
  }
  mkBtn("open", "Open cover", () => { st.open = !st.open; refreshUI(); });
  mkBtn("explode", "Exploded view", () => { st.explode = !st.explode; refreshUI(); });
  mkBtn("flow", "Power flow", () => { st.flow = !st.flow; refreshUI(); });
  mkBtn("labels", "Labels", () => { st.labels = !st.labels; refreshUI(); });
  mkBtn("auto", "Auto-rotate", () => { st.auto = !st.auto; controls.autoRotate = st.auto; controls.autoRotateSpeed = 2.2; refreshUI(); });
  mkBtn("reset", "Reset view", () => { camera.position.copy(CAM0.pos); goalTgt.copy(CAM0.tgt); controls.target.copy(CAM0.tgt); controls.update(); });
  mkBtn("full", "⛶ Fullscreen", () => setFull(!st.full)).classList.add("us-full");
  container.appendChild(ui);

  function setFull(on) {
    st.full = on;
    container.classList.toggle("is-full", on);
    document.body.classList.toggle("us-noscroll", on);
    btn.full.textContent = on ? "✕ Exit fullscreen" : "⛶ Fullscreen";
    resize();
  }
  const onKey = (ev) => { if (ev.key === "Escape" && st.full) setFull(false); };
  window.addEventListener("keydown", onKey);

  function refreshUI() {
    btn.open.textContent = st.open ? "Close cover" : "Open cover";
    ["open", "explode", "flow", "labels", "auto"].forEach((k) => btn[k].classList.toggle("on", !!st[k]));
    Object.keys(partBtns).forEach((k) => partBtns[k].classList.toggle("on", k === st.sel));
    cap.hidden = !st.flow;
    if (st.open && !st.openedOnce) st.openedOnce = true;
  }

  function section(label, text, extra) {
    const h = document.createElement("h5"); h.textContent = label;
    const p = document.createElement("p"); p.textContent = text;
    if (extra) { p.dir = "rtl"; p.className = "ps-ar"; }
    detail.appendChild(h); detail.appendChild(p);
  }
  function renderDetail() {
    detail.textContent = "";
    if (!st.sel) { detail.hidden = true; return; }
    const c = CMAP[st.sel];
    const head = document.createElement("div"); head.className = "ps-head";
    const t = document.createElement("div");
    const s1 = document.createElement("strong"); s1.textContent = c.n;
    const s2 = document.createElement("span"); s2.textContent = c.ar; s2.dir = "rtl";
    t.appendChild(s1); t.appendChild(s2);
    const x = document.createElement("button"); x.type = "button"; x.textContent = "×"; x.setAttribute("aria-label", "Close"); x.onclick = () => select(null);
    head.appendChild(t); head.appendChild(x); detail.appendChild(head);
    if (c.hv) {
      const w = document.createElement("div"); w.className = "ps-warn";
      w.textContent = "⚠ Hazardous voltage area. Isolate from mains and discharge the DC bus before touching.";
      detail.appendChild(w);
    }
    section("Definition", c.def);
    section("Function", c.fn);
    section("Working principle", c.wp);
    section("Interaction with other components", c.int);
    section("Common faults", c.faults);
    section("Maintenance procedures", c.maint);
    section("الشرح بالعربية", c.arT, true);
    detail.hidden = false; detail.scrollTop = 0;
  }

  function select(id) {
    st.sel = id;
    goalTgt.copy(id ? comp[id].anchor : CAM0.tgt);
    renderDetail(); refreshUI();
  }

  /* ---------- الاختيار بالنقر/اللمس ---------- */
  const ray = new THREE.Raycaster();
  let down = null, nPtr = 0, multi = false;
  dom.addEventListener("pointerdown", (ev) => {
    nPtr++; if (nPtr > 1) { multi = true; down = null; return; }
    down = { x: ev.clientX, y: ev.clientY, id: ev.pointerId };
  });
  dom.addEventListener("pointerup", (ev) => {
    nPtr = Math.max(0, nPtr - 1);
    if (multi) { if (!nPtr) multi = false; down = null; return; }
    if (!down || down.id !== ev.pointerId) { down = null; return; }
    const moved = Math.hypot(ev.clientX - down.x, ev.clientY - down.y); down = null;
    if (moved > (ev.pointerType === "touch" ? 12 : 5)) return;
    const r = dom.getBoundingClientRect();
    ray.setFromCamera({ x: (ev.clientX - r.left) / r.width * 2 - 1, y: -((ev.clientY - r.top) / r.height) * 2 + 1 }, camera);
    const hit = ray.intersectObjects(pickables.filter((m) => m.visible), false)[0];
    if (!hit) { select(null); return; }
    const id = hit.object.userData.part;
    if (FAN) { if (id === "fan" && sim) sim.fanClick(); return; }
    select(st.sel === id ? null : id);
  });
  dom.addEventListener("pointercancel", () => { nPtr = Math.max(0, nPtr - 1); if (!nPtr) multi = false; down = null; });

  /* ---------- الحجم ---------- */
  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize); ro.observe(container);
  resize();

  /* ---------- الحلقة ---------- */
  const clock = new THREE.Clock();
  const colA = new THREE.Color(), colB = new THREE.Color();
  const v = new THREE.Vector3();
  let raf = 0, alive = true;

  function updateFlow(dt) {
    flowD += dt * 1.5;
    const mainP_ = buildPath(FLOW_NODES, SEG_COLOR);
    /* الخط الملوّن */
    const pos = lineGeo.attributes.position.array, col = lineGeo.attributes.color.array;
    const n = Math.min(mainP_.pts.length, MAXP);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = mainP_.pts[i].x; pos[i * 3 + 1] = mainP_.pts[i].y; pos[i * 3 + 2] = mainP_.pts[i].z;
      colA.setHex(mainP_.cols[Math.max(0, i - 1)] ?? COL.ac); col[i * 3] = colA.r; col[i * 3 + 1] = colA.g; col[i * 3 + 2] = colA.b;
    }
    lineGeo.setDrawRange(0, n); lineGeo.attributes.position.needsUpdate = true; lineGeo.attributes.color.needsUpdate = true;
    /* مسار التغذية الراجعة: الخرج → التغذية الراجعة → PWM → MOSFET */
    const fbP_ = buildPath(["outconn", "feedback", "pwm", "mosfet"], [COL.fb, COL.fb, COL.fb]);
    const fpos = fbGeo.attributes.position.array, fn = Math.min(fbP_.pts.length, MAXP);
    for (let i = 0; i < fn; i++) { fpos[i * 3] = fbP_.pts[i].x; fpos[i * 3 + 1] = fbP_.pts[i].y + 0.06; fpos[i * 3 + 2] = fbP_.pts[i].z; }
    fbGeo.setDrawRange(0, fn); fbGeo.attributes.position.needsUpdate = true; fbLine.computeLineDistances();

    /* الجسيمات */
    const parts = [];
    let leadSeg = 0;
    mainP.forEach((s, i) => {
      const d = flowD + i * (mainP_.total / mainP.length);
      const si = atPath(mainP_, d, s.position);
      s.material.color.setHex(mainP_.cols[si] ?? COL.ac); s.visible = true;
      parts.push({ p: s.position, c: mainP_.cols[si] });
      if (i === 0) leadSeg = si;
    });
    fbP.forEach((s, i) => { atPath(fbP_, flowD * 0.9 + i * (fbP_.total / fbP.length), s.position); s.visible = true; });
    /* توهّج المكوّنات القريبة من الجسيمات */
    COMPS.forEach((c) => {
      const o = comp[c.id]; let best = 0, bc = COL.ac;
      if (!GLOW_IDS.has(c.id)) { o.glow = 0; return; }
      const ap = nodePos(c.id, v);
      parts.forEach((q) => { const d = q.p.distanceTo(ap); const gl = 1 - d / 0.8; if (gl > best) { best = gl; bc = q.c; } });
      if (c.id === "pwm" || c.id === "feedback") {
        fbP.forEach((s) => { const gl = 1 - s.position.distanceTo(ap) / 0.8; if (gl > best) { best = gl; bc = COL.fb; } });
      }
      o.glow = Math.max(0, best); o.glowCol = bc;
    });
    /* التعليق التوضيحي: أقرب عقدة للجسيم الرئيسي */
    let seg = 0; { let bd = 1e9; const lead = mainP[0].position;
      FLOW_NODES.forEach((id, i) => { const d = lead.distanceTo(nodePos(id, tmpB)); if (d < bd) { bd = d; seg = Math.min(i, SEG_TEXT.length - 1); } }); }
    const text = SEG_TEXT[seg];
    if (text !== caption) {
      caption = text; cap.textContent = "";
      const dot = document.createElement("i"); dot.style.background = "#" + SEG_COLOR[seg].toString(16).padStart(6, "0");
      const sp = document.createElement("span"); sp.textContent = text;
      const fb = document.createElement("em"); fb.textContent = FB_TEXT;
      cap.appendChild(dot); cap.appendChild(sp); cap.appendChild(fb);
    }
  }

  function animate() {
    if (!alive) return;
    raf = requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    e += ((st.explode ? 1 : 0) - e) * 0.1;
    lidA += ((st.open ? 1 : 0) - lidA) * 0.1;
    spin += dt * (st.flow ? 14 : 2);

    /* الانفجار */
    COMPS.forEach((c) => { const o = comp[c.id]; o.g.position.copy(o.base).addScaledVector(o.ex, e); });
    lidPivot.rotation.x = -1.95 * lidA;
    lidPivot.position.y = 1.55 + 3.4 * e;
    wallsGroup.children.forEach((w) => { w.material.opacity = 0.13 * (1 - 0.6 * e); });
    wallsGroup.position.y = 0;
    const rotor = comp.fan.g.userData.rotor; if (rotor && !FAN) rotor.rotation.y = spin;

    /* التدفق */
    flowLine.visible = fbLine.visible = st.flow;
    if (st.flow) updateFlow(dt); else { mainP.forEach((s) => (s.visible = false)); fbP.forEach((s) => (s.visible = false)); caption = ""; COMPS.forEach((c) => (comp[c.id].glow = 0)); }

    /* ألوان التحديد والتوهج */
    COMPS.forEach((c) => {
      const isSel = st.sel === c.id, dim = st.sel && !isSel;
      (matsById[c.id] || []).forEach((o) => {
        if (isSel) o.m.emissive.setHex(0x1d8f86);
        else if (o.glowOK !== false && comp[c.id].glow > 0) { o.m.emissive.setHex(comp[c.id].glowCol); o.m.emissive.multiplyScalar(0.45 * comp[c.id].glow); }
        else o.m.emissive.setHex(0x000000);
        const op = dim ? o.base * 0.22 : o.base;
        if (o.m.opacity !== op) { o.m.opacity = op; o.m.transparent = op < 1; o.m.depthWrite = op >= 1; }
      });
      /* التسمية: للمكوّن المختار أو عند تفعيل Labels */
      const L = comp[c.id].label;
      L.visible = st.labels || isSel;
      if (L.visible) L.position.set(comp[c.id].g.position.x + (comp[c.id].anchor.x - comp[c.id].base.x), comp[c.id].g.position.y + 1.45, comp[c.id].g.position.z + (comp[c.id].anchor.z - comp[c.id].base.z));
    });
    /* إظهار اللوحة الخلفية للغطاء عند التحديد: المكوّنات الأخرى باهتة فقط */

    if (sim) sim.step(dt);
    controls.target.lerp(goalTgt, 0.08);
    controls.update();
    renderer.render(scene, camera);
  }

  /* ======================= Corrective Maintenance: cooling-fan scenario (js/fansim.js) ======================= */
  const makeFan = () => { cur = "spare"; cache = new Map(); const g = new THREE.Group(); B.fanBig(g); return g; };
  let sim = null;
  if (FAN) sim = createFanSim({ THREE, scene, camera, goalTgt, container, dom, comp, makeFan, st, refreshUI, side, wallsGroup, onExit: (opts && opts.onExit) || null,
    setHeat: (h) => ["heatsink", "mosfet", "xfmr", "secrect"].forEach((id) => (matsById[id] || []).forEach((o) => { if (st.sel !== id) { o.m.emissive.setHex(0xff3a10); o.m.emissive.multiplyScalar(0.55 * h); } })) });
  refreshUI();
  animate();

  function destroy() {
    alive = false; cancelAnimationFrame(raf);
    window.removeEventListener("keydown", onKey);
    ro.disconnect(); controls.dispose();
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); }); }
    });
    renderer.dispose();
    if (sim) sim.destroy();
    dom.remove(); side.remove(); ui.remove(); detail.remove(); cap.remove();
    container.classList.remove("has-3d", "has-tx", "is-full");
    document.body.classList.remove("us-noscroll");
  }
  return { destroy };
}
