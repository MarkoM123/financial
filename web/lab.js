"use strict";
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
const colors = Array.from({ length: 12 }, (_, i) => "var(--plot" + i + ")");
const num = (x, d = 0) =>
  x.toLocaleString("sr-Latn-RS", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
const eur = (x, d = 0) => num(x, d) + " €",
  pct = (x) => num(x, 2) + "%";
const dot = (i) => `<i class="dot" style="background:${colors[i]}"></i>`;
const card = (s, v, t) =>
  `<article class="card"><div>${s}</div><b class="value">${v}</b><p>${t}</p></article>`;
const cards = (...a) =>
  '<div class="cards">' +
  a.join("").replace('class="card"', 'class="card hero"') +
  "</div>";
const select = (id, opts, current) =>
  `<select id="${id}" aria-label="${id}">${Object.entries(opts)
    .map(
      ([k, v]) =>
        `<option value="${k}" ${k == current ? "selected" : ""}>${v}</option>`,
    )
    .join("")}</select>`;
const panel = (title, body, tools = "") =>
  `<section><div class="panelHead"><h2>${title}</h2><div class="tools">${tools}</div></div>${body}</section>`;
const table = (head, rows) =>
  `<div class="scroll"><table><thead><tr>${head.map((x) => `<th>${x}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => "<tr>" + row.map((x) => `<td>${x}</td>`).join("") + "</tr>").join("")}</tbody></table></div>`;
function csv(rows, file) {
  const data = rows
    .map((row) =>
      row
        .map((v) =>
          typeof v === "number" ? v.toFixed(2).replace(".", ",") : v,
        )
        .join(";"),
    )
    .join("\r\n");
  download(file, "\ufeff" + data, "text/csv");
}
function download(file, data, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type }));
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
function chart(series, labels, unit = " €") {
  const W = 870,
    H = 315,
    x0 = 78,
    span = W - x0 - 26,
    top = 12,
    bottom = H - 32;
  if (series.every((s) => hidden.has(s.key))) hidden.clear();
  const visible = series.filter((s) => !hidden.has(s.key));
  const values = visible.flatMap((s) => s.data);
  const hi = Math.max(1, ...values) * 1.05,
    lo = Math.min(0, ...values);
  const x = (i) => x0 + (span * i) / (labels.length - 1),
    y = (v) => bottom - ((bottom - top) * (v - lo)) / (hi - lo);
  const axis = (v) =>
    Math.abs(v) >= 1e6
      ? num(v / 1e6, 1) + " mil."
      : Math.abs(v) >= 1000
        ? num(v / 1000) + " hilj."
        : num(v, 0);
  let svg = "";
  for (let i = 0; i <= 4; i++) {
    const v = lo + ((hi - lo) * i) / 4;
    svg += `<path d="M${x0} ${y(v)}h${span}" stroke="var(--grid)" stroke-dasharray="4 4"/><text x="${x0 - 11}" y="${y(v) + 4}" text-anchor="end">${axis(v)}</text>`;
  }
  labels.forEach((t, i) => {
    if (
      i === labels.length - 1 ||
      (i % Math.ceil((labels.length - 1) / 6) === 0 &&
        i < labels.length - 1 - (labels.length - 1) * 0.065)
    )
      svg += `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${t}</text>`;
  });
  visible.forEach((s) => {
    const points = s.data.map((v, i) => x(i) + "," + y(v)).join(" ");
    svg += `<polyline points="${points}" fill="none" stroke="${colors[s.i]}" stroke-width="2.7" stroke-linejoin="round"/><circle cx="${x(labels.length - 1)}" cy="${y(s.data.at(-1))}" r="3.5" fill="${colors[s.i]}"/>`;
  });
  $("#plot").innerHTML =
    `<div class="chart"><svg viewBox="0 0 ${W} ${H}" font-size="13" fill="var(--muted)" role="img" aria-label="Kretanje vrednosti"><g>${svg}</g><path id="cross" stroke="var(--muted)" stroke-dasharray="3 3"/></svg><div hidden class="tip"></div></div><div class="legend">${series.map((s) => `<button class="${hidden.has(s.key) ? "off" : ""}">${dot(s.i)}${s.text}</button>`).join("")}</div>`;
  $$(".legend button").forEach(
    (b, i) =>
      (b.onclick = () => {
        const k = series[i].key;
        if (hidden.has(k)) hidden.delete(k);
        else if (visible.length > 1) hidden.add(k);
        chart(series, labels, unit);
      }),
  );
  const el = $(".chart svg"),
    tip = $(".tip");
  el.onpointermove = (e) => {
    const bounds = el.getBoundingClientRect(),
      pos = ((e.clientX - bounds.left) * W) / bounds.width;
    const i = Math.min(
      labels.length - 1,
      Math.max(0, Math.round(((pos - x0) / span) * (labels.length - 1))),
    );
    $("#cross").setAttribute("d", `M${x(i)} ${top}V${bottom}`);
    tip.innerHTML =
      "<b>" +
      labels[i] +
      "</b>" +
      visible
        .map(
          (s) =>
            `<div><span>${dot(s.i)}${s.key}</span><b>${num(s.data[i])}${unit}</b></div>`,
        )
        .join("");
    tip.hidden = false;
    tip.style.left =
      Math.max(
        0,
        (x(i) * bounds.width) / W +
          (pos > W * 0.6 ? -tip.offsetWidth - 14 : 12),
      ) + "px";
  };
  el.onpointerleave = () => {
    tip.hidden = true;
    $("#cross").removeAttribute("d");
  };
}

const tabs = {
  portfolio: "Portfolio",
  history: "Istorija",
  stress: "Stres test",
  property: "Nekretnine",
};
const titles = {
  portfolio: "Simulator ulaganja",
  history: "Istorijske krive",
  stress: "Otpornost portfolija",
  property: "Kupovina za izdavanje",
};
const strategies = {
  "Mešoviti portfolio": { ACWI: 50, AGG: 20, IAU: 15, IYR: 10, WTI: 5 },
  "Akcije i obveznice": { SP: 60, AGG: 40 },
  "Globalni fondovi": { ACWI: 60, EEM: 20, AGG: 20 },
  Sirovine: { IAU: 50, SLV: 20, WTI: 30 },
  Defanzivni: { AGG: 50, BANK: 30, IAU: 20 },
  "Nekretnine i zlato": { IYR: 70, IAU: 30 },
};
let cfg,
  p,
  keys,
  tab = "portfolio",
  hidden = new Set(),
  seq = 0,
  timer,
  mode = 0,
  result;
const end = (a) => a.at(-1);
const usd = (x) => num(x) + " $";
const nameOf = (k) => cfg.assets[k][0];
const line = (key, data, i, text = key) => ({ key, data, i, text });
const labels = (a) => a.map((_, m) => (m ? m + ". mes." : "Start"));
const seriesColor = (k) => keys.indexOf(k);
const info = (t) => "<p>" + t + "</p>";
const field = (k, t, u = "€", max, step = 1, min = 0) =>
  `<label for="${k}">${t}<span><input type="number" id="${k}" step="any" value="${p[k]}"><i>${u}</i></span>${max ? `<input aria-label="${t} • klizač" type="range" data-for="${k}" value="${p[k]}" min="${min}" max="${max}" step="${step}">` : ""}</label>`;
function build() {
  hidden.clear();
  $("#heading").textContent = titles[tab];
  $("#nav").innerHTML =
    Object.entries(tabs)
      .map(
        ([k, t]) =>
          `<button data-tab="${k}" class="${k === tab ? "active" : ""}">${t}</button>`,
      )
      .join("") + '<a href="/housing">Stanovanje</a>';
  const hist = tab === "history",
    prop = tab === "property",
    currency = hist ? "$" : "€";
  const amounts =
    field("initial", "Početni ulog", currency, 100000, 500) +
    field("monthly", "Mesečna uplata", currency, 3000, 25);
  let box = prop ? "" : amounts;
  if (hist) {
    box +=
      field("start", "Prva godina", "", 2025, 1, 2006) +
      field("end", "Poslednja godina", "", 2025, 1, 2006) +
      info(
        "Isti brojevi se tumače kao USD bez konverzije iz EUR. Zbir 12 uplata dodaje se na kraju svake godine.",
      );
  } else {
    box += field("years", "Period", "god.", 50, 1, 1);
    if (tab === "stress") {
      box +=
        '<button type="button" id="spread">Rasporedi šokove unutar perioda</button>' +
        field("cash", "Početna rezerva", "€", 30000, 250) +
        "<h3>Pad tržišta</h3>" +
        field("drop", "Pad rizične imovine", "%", 100) +
        field("crashAt", "Mesec pada", "mes.", p.years * 12, 1, 1) +
        "<h3>Gubitak posla</h3>" +
        field("jobAt", "Prvi mesec bez posla", "mes.", p.years * 12, 1, 1) +
        field("duration", "Trajanje", "mes.", 36) +
        field("living", "Mesečni manjak za život", "€", 4000, 50) +
        "<h3>Vanredni trošak</h3>" +
        field("cost", "Iznos", "€", 30000, 250) +
        field("costAt", "Mesec troška", "mes.", p.years * 12, 1, 1);
    }
    if (prop)
      box +=
        field("price", "Cena nekretnine", "€", 500000, 5000, 5000) +
        field("down", "Učešće", "%", 100) +
        field("interest", "Kamata", "%", 15, 0.1) +
        field("term", "Rok kredita", "god.", 40, 1, 1) +
        field("rent", "Mesečna kirija", "€", 3000, 25) +
        field("growth", "Godišnji rast cene", "%", 15, 0.5, -10) +
        field("maintenance", "Održavanje godišnje", "%") +
        field("tax", "Porez na kiriju", "%") +
        field("vacancy", "Prazni meseci godišnje", "mes.") +
        field("buy", "Trošak kupovine", "%") +
        field("sale", "Trošak prodaje", "%");
  }
  const presets = {
    ...strategies,
    ...Object.fromEntries(keys.map((k) => [nameOf(k), { [k]: 100 }])),
  };
  box +=
    "<h3>Raspodela ulaganja</h3>" +
    select(
      "preset",
      {
        "": "Izaberi model…",
        ...Object.fromEntries(Object.keys(presets).map((k) => [k, k])),
      },
      "",
    ) +
    info(
      "Unesi relativne udele. Zbir se automatski svodi na 100%. Nula isključuje instrument.",
    ) +
    (hist
      ? ""
      : info(
          "Godišnje stope su tvoje pretpostavke u EUR. Početne vrednosti su primeri, bez oslonca na istorijski prosek.",
        )) +
    '<div class="mix"><small>Instrument</small><small>Udeo</small><small>' +
    (hist ? "" : "% god.") +
    "</small></div>" +
    keys
      .map(
        (k) =>
          `<div class="mix"><label for="w${k}" title="${k}">${nameOf(k)}</label><input type="number" aria-label="Udeo ${k}" id="w${k}" value="${p["w" + k]}">${hist ? "" : `<input type="number" aria-label="Prinos ${k}" step="any" id="r${k}" value="${p["r" + k]}">`}</div>`,
      )
      .join("");
  if (!hist)
    box +=
      "<h3>Pretpostavke</h3>" +
      field("fee", "Platforma godišnje • ceo portfolio", "%") +
      field("ter", "Godišnji TER van depozita", "%") +
      field("commission", "Broker po nalogu", "%") +
      field("minimum", "Minimalna provizija po nalogu", "€") +
      field("fx", "FX po nalogu", "%") +
      info(
        "Za stope koje već uključuju TER unesi 0. Minimum i FX važe po instrumentu pri kupovini i prodaji, osim za depozit. Rebalans je bez troška.",
      ) +
      "<h3>Obnova depozita</h3>" +
      field("resetYear", "Godina promene (0 bez promene)", "god.") +
      field("renewal", "Nova godišnja stopa", "%") +
      info(
        "Nova stopa važi od početka izabrane godine. Stvarna kamata pri obnovi može se promeniti.",
      ) +
      (prop ? "" : field("raiseBy", "Godišnji rast uplate", "%")) +
      (tab === "portfolio"
        ? field("inflation", "Inflacija godišnje", "%")
        : "");
  $("#form").innerHTML = box;
  if (tab === "stress")
    $("#spread").onclick = () => {
      p.crashAt = p.years * 3;
      p.jobAt = p.years * 6;
      p.costAt = p.years * 9;
      build();
    };
  $("#preset").onchange = (e) => {
    const obj = presets[e.target.value];
    if (!obj) return;
    keys.forEach((k) => (p["w" + k] = obj[k] || 0));
    build();
  };
  refresh();
}
$("#form").onsubmit = (e) => e.preventDefault();
$("#form").oninput = (e) => {
  const el = e.target,
    k = el.dataset.for || el.id;
  if (k === "preset") return;
  const slider = $('[data-for="' + k + '"]');
  p[k] = el.value === "" ? null : Number(el.value);
  if (el.dataset.for) $("#" + k).value = p[k];
  else if (slider) slider.value = p[k];
  if (k === "years" && tab === "stress")
    for (const key of ["crashAt", "jobAt", "costAt"])
      $('[data-for="' + key + '"]').max = Math.max(1, p.years * 12);
  hidden.clear();
  refresh();
};
function refresh() {
  const req = ++seq;
  clearTimeout(timer);
  $("#out").classList.add("busy");
  timer = setTimeout(async () => {
    try {
      const r = await fetch("/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: tab, inputs: p }),
      });
      const data = await r.json();
      if (req !== seq) return;
      if (!r.ok) throw Error(data.error);
      $("#error").textContent = "";
      result = data;
      draw();
    } catch (e) {
      if (req === seq) {
        $("#out").innerHTML = "";
        $("#error").textContent = e.message;
      }
    } finally {
      if (req === seq) $("#out").classList.remove("busy");
    }
  }, 65);
}
function show(summary, title, options, series, axis, desc, more, unit = " €") {
  $("#out").innerHTML =
    summary +
    panel(
      title,
      '<div id="plot"></div>' + info(desc),
      select("metric", options, mode) + '<button id="csv">↓ CSV</button>',
    ) +
    more;
  $("#metric").onchange = (e) => {
    mode = Number(e.target.value);
    hidden.clear();
    draw();
  };
  $("#csv").onclick = () =>
    csv(
      [
        ["Period", ...series.map((s) => s.text + unit)],
        ...axis.map((t, i) => [t, ...series.map((s) => s.data[i])]),
      ],
      tab + ".csv",
    );
  chart(series, axis, unit);
}
function portfolio(d) {
  const b = d.base,
    final = end(b.liquid),
    paid = end(b.invested);
  const active = Object.keys(d.weights);
  const summary = cards(
    card(
      "Vrednost portfolija",
      eur(final),
      "Posle " + p.years + " god. • bez rezerve",
    ),
    card("Ukupno uloženo", eur(paid), eur(final - paid) + " rezultat"),
    card(
      "Današnja kupovna moć",
      eur(end(b.real)),
      pct(d.rate) +
        " očekivano na početku • godišnje posle TER i platforme, pre naloga",
    ),
  );
  const series = [
    line("Portfolio", b.liquid, 11),
    ...(mode
      ? active.map((k) => line(k, d.assets[k], seriesColor(k), nameOf(k)))
      : [line("Uplate", b.invested, 1), line("Realno", b.real, 3)]),
  ];
  const stack =
    '<div class="stack">' +
    active
      .map(
        (k) =>
          `<div title="${k}" style="width:${100 * d.weights[k]}%;background:${colors[seriesColor(k)]}"></div>`,
      )
      .join("") +
    "</div>";
  const rows = keys.map((k) => [
    dot(seriesColor(k)) + nameOf(k),
    d.weights[k] ? pct(100 * d.weights[k]) : "—",
    pct(p["r" + k]),
    eur(end(d.assets[k])),
    eur(end(d.assets[k]) - paid),
    `<button data-only="${k}">100% ${k}</button>`,
  ]);
  show(
    summary,
    mode ? "Isti ulog u svakom instrumentu" : "Rast portfolija",
    ["Uplate i inflacija", "Poredi instrumente"],
    series,
    labels(b.liquid),
    "Pređi preko krive za mesečne iznose. Klik na legendu sakriva liniju. Uplate su krajem meseca.",
    panel(
      "Raspodela i alternative",
      stack +
        info(
          "Poslednje dve novčane kolone pokazuju ishod kada ceo ulog usmeriš u jedan instrument. Stope u parametrima su promenljive pretpostavke.",
        ) +
        table(
          [
            "Instrument",
            "Udeo",
            "Pretpostavka EUR • početna",
            "Samostalno",
            "Rezultat",
            "Izbor",
          ],
          rows,
        ),
    ) +
      panel(
        "Troškovi tokom perioda",
        table(
          [
            "Platforma",
            "TER",
            "Broker i FX",
            "Prodaja na kraju¹",
            "Posle prodaje",
          ],
          [
            [
              eur(b.platform, 2),
              eur(b.ter, 2),
              eur(b.trading, 2),
              eur(b.exitFee, 2),
              eur(final - b.exitFee, 2),
            ],
          ],
        ) +
          info(
            "¹ Grafikon pokazuje vrednost pre završne prodaje. Troškovi su nominalni, bez izgubljenog prinosa. Minimum može potrošiti ceo mali nalog.",
          ),
      ) +
      coverage() +
      panel(
        "Kako računamo",
        info(
          "Svakog meseca vraćamo zadate udele. Naknada platforme se primenjuje na ceo portfolio. TER se primenjuje na udele van depozita. Nafta i kuće modeluju samo promenu cene, bez troška držanja i rente. Za kupovinu na kredit koristi Nekretnine.",
        ),
      ),
  );
  $$("[data-only]").forEach(
    (btn) =>
      (btn.onclick = () => {
        keys.forEach((k) => (p["w" + k] = k === btn.dataset.only ? 100 : 0));
        build();
      }),
  );
}
function stress(d) {
  const names = {
    base: "Bez šoka",
    crash: "Pad tržišta",
    job: "Bez posla",
    cost: "Trošak",
    all: "Kombinovano",
  };
  const a = d.all,
    peak = Math.max(...a.missing);
  const summary = cards(
    card(
      "Posle svih šokova",
      eur(end(a.net)),
      "Sa rezervom, umanjeno za manjak",
    ),
    card(
      "Razlika prema osnovi",
      eur(end(a.net) - end(d.base.net)),
      eur(a.skipped) + " propuštenih uplata",
    ),
    card("Najveći manjak", eur(peak), eur(a.sold) + " prodato iz portfolija"),
  );
  const field = ["net", "liquid", "reserve", "missing"][mode];
  const series = Object.keys(names).map((k, i) =>
    line(names[k], d[k][field], [0, 1, 2, 6, 8][i]),
  );
  const rows = Object.entries(names).map(([k, n]) => [
    n,
    eur(d[k].loss),
    eur(d[k].sold),
    eur(d[k].trading, 2),
    eur(d[k].skipped),
    eur(Math.max(...d[k].missing)),
    eur(end(d[k].net)),
  ]);
  const schedule = [
    ["Pad", p.crashAt],
    ["Gubitak posla", p.jobAt],
    ["Vanredni trošak", p.costAt],
  ]
    .map(
      ([n, m]) =>
        n + " • " + m + ". mesec" + (m > 12 * p.years ? " (van perioda)" : ""),
    )
    .join("   /   ");
  show(
    summary +
      ([p.crashAt, p.jobAt, p.costAt].some((m) => m > p.years * 12)
        ? '<div class="note">Neki događaji su van perioda. Promeni mesec ili klikni „Rasporedi šokove unutar perioda”.</div>'
        : ""),
    "Pet scenarija",
    ["Neto imovina", "Portfolio", "Rezerva", "Nepokriveni troškovi"],
    series,
    labels(a.net),
    schedule,
    panel(
      "Posledice po scenario",
      table(
        [
          "Scenario",
          "Pad u novcu",
          "Prodato bruto",
          "Broker i FX",
          "Preskočeno",
          "Maks. manjak",
          "Kraj",
        ],
        rows,
      ) +
        info(
          "Pad nastupa pre prinosa i ne pogađa depozit i rezervu. Tokom nezaposlenosti nema uplata. Troškovi prvo smanjuju rezervu, zatim ulaganja. Ostatak je beskamatni manjak koji pokrivaju buduće uplate. Rezerva se ne dopunjava automatski.",
        ),
    ),
  );
}
function coverage() {
  const notes = {
    SP: "Ukupni prinos indeksa sa dividendama.",
    ACWI: "Globalni akcijski ETF • ukupni NAV prinos.",
    AGG: "Američke obveznice • ukupni NAV prinos ETF-a.",
    EEM: "Tržišta u razvoju • ukupni NAV prinos ETF-a.",
    IYR: "Akcije nekretninskih društava i REIT-ova • NAV ETF-a.",
    IAU: "NAV trusta IAU. Razlikuje se od spot cene zlata.",
    SLV: "NAV trusta SLV. Razlikuje se od spot cene srebra.",
    WTI: "Spot cena nafte, bez troška držanja i rolanja fjučersa. Nije prinos investicione strategije.",
    USA: "Case-Shiller bez rente, održavanja, poreza i troškova kupovine i prodaje.",
    BANK: "Pretpostavljena kamata. Pri obnovi možeš promeniti stopu.",
    X: "Korisnički definisana stopa bez referentne serije.",
  };
  return panel(
    "Pokrivenost istorije • USD",
    table(
      ["Instrument", "Dostupne godine", "Šta meri serija"],
      keys.map((k) => {
        const [, , data, url] = cfg.assets[k];
        return [
          url
            ? `<a href="${url}" target="_blank" rel="noopener">${k} ↗</a>`
            : nameOf(k),
          data.length
            ? 2026 -
              data.length +
              "–2025" +
              (data.length <= 5 ? " • kratka serija" : "")
            : "Nema podataka",
          `<div class="description">${notes[k]}</div>`,
        ];
      }),
    ) +
      info(
        "USD bez konverzije u EUR. Kratke serije su ograničen uzorak. Za duže periode prikazuju se samo instrumenti sa potpunom istorijom.",
      ),
  );
}
function historical(d) {
  const n = p.end - p.start + 1,
    axis = Array.from({ length: n + 1 }, (_, i) => String(p.start - 1 + i));
  const order = Object.keys(d.series);
  const series = order.map((k) =>
    line(
      k,
      d.series[k][["balance", "index", "drawdown"][mode]],
      k === "Mix" ? 11 : seriesColor(k),
      k === "Mix" ? "Moj portfolio" : nameOf(k),
    ),
  );
  const paid = p.initial + 12 * p.monthly * n;
  if (!mode)
    series.push(
      line(
        "Uplate",
        axis.map((_, i) => p.initial + 12 * p.monthly * i),
        9,
      ),
    );
  const rows = order.map((k) => {
    const v = d.series[k];
    return [
      k === "Mix"
        ? "Moj portfolio"
        : `<a href="${cfg.assets[k][3]}" target="_blank" rel="noopener">${k} · ${nameOf(k)}</a>`,
      usd(end(v.balance)),
      usd(end(v.balance) - paid),
      pct(v.cagr),
      pct(v.mean),
      pct(Math.min(...v.rates)),
      pct(Math.min(...v.drawdown)),
    ];
  });
  const annual = axis.slice(1).map((year, i) => [
    year,
    ...order.map((k) => {
      const x = d.series[k].rates[i];
      return `<span class="${x < 0 ? "bad" : "win"}">${pct(x)}</span>`;
    }),
  ]);
  const warn = d.excluded.length
    ? '<div class="note">Za ceo period nema podataka za ' +
      d.excluded.join(", ") +
      ". Portfolio je izostavljen. Izaberi dostupne instrumente ili kraći period.</div>"
    : "";
  const summary =
    cards(
      card("Ukupno uloženo", usd(paid), p.start + " – " + p.end),
      card(
        "Moj portfolio",
        d.series.Mix ? usd(end(d.series.Mix.balance)) : "—",
        "Godišnje vraćanje udela",
      ),
      card(
        "S&P 500",
        usd(end(d.series.SP.balance)),
        "Sa reinvestiranim dividendama",
      ),
    ) + warn;
  show(
    summary,
    "Istorijsko poređenje",
    ["Vrednost sa uplatama", "Indeks • početak 100", "Pad od maksimuma (%)"],
    series,
    axis,
    "Prva tačka je kraj prethodne godine. Uplate se sabiraju i dodaju krajem godine. Izaberi linije preko legende.",
    panel(
      "Rezultati i izvori",
      table(
        [
          "Instrument ↗",
          "Kraj",
          "Rezultat",
          "Istorijski CAGR",
          "Aritmetički prosek",
          "Najslabija godina",
          "Maks. pad",
        ],
        rows,
      ) +
        info(
          "Pad se meri između krajeva godina, pa ne obuhvata sve padove unutar godine. CAGR je složeni godišnji prinos bez uplata. Aritmetički prosek je zbir godišnjih prinosa podeljen brojem godina. NAV već odražava troškove fonda. Klikni na instrument za izvor. Godišnje serije u USD ne uključuju kurs, naknade simulatora ili porez.",
        ),
    ) +
      panel(
        "Godišnji prinosi",
        table(["Godina", ...order], annual.reverse()) +
          info(
            "2006–2025: S&P 500 sa dividendama, decembarski prosek WTI (EIA) i indeks cena kuća Case-Shiller SAD (FRED). Nafta ne uključuje trošak fjučersa, kuće ne uključuju rentu. Za 2021–2025 dodati su iShares NAV prinosi. Istorija je ugrađena i ne osvežava se automatski.",
          ),
      ) +
      coverage(),
    mode === 2 ? "%" : mode ? "" : " $",
  );
}
function propertyView(d) {
  const summary = cards(
    card("Neto posle prodaje", eur(d.exit), "Uključuje uložene viškove kirije"),
    card(
      "Isti novac u portfoliju",
      eur(d.alternativeExit),
      eur(d.exit - d.alternativeExit) + " razlika nekretnine",
    ),
    card(
      "Prva mesečna razlika",
      eur(d.flows[1], 2),
      "Rata " + eur(d.installment, 2),
    ),
  );
  const series = mode
    ? [line("Neto kirija posle rate", d.flows, 3)]
    : [
        line("Vlasnički kapital + viškovi", d.equity, 0),
        line("Portfolio", d.alternative, 1),
        line("Dug", d.loan, 3),
      ];
  const rows = d.loan.flatMap((v, m) =>
    m % 12
      ? []
      : [
          [
            m / 12,
            eur(d.equity[m]),
            eur(v),
            eur(d.alternative[m]),
            m ? eur(d.flows[m], 2) : "—",
          ],
        ],
  );
  show(
    summary,
    "Nekretnina ili portfolio",
    ["Vrednost i dug", "Mesečni tok"],
    series,
    labels(d.loan),
    "Početni kapital " +
      eur(d.seed) +
      " uključuje učešće i trošak kupovine. Ukupne doplate vlasnika iznose " +
      eur(d.extra) +
      ".",
    panel(
      "Godišnji pregled",
      table(
        [
          "Godina",
          "Kapital + viškovi",
          "Dug",
          "Portfolio",
          "Tok poslednjeg meseca",
        ],
        rows,
      ) +
        info(
          "Kirija je fiksna. Prazni meseci i godišnje održavanje raspoređeni su ravnomerno. Višak kirije se ulaže u portfolio. Alternativa prima isti početni kapital i svaku doplatu vlasnika. Završne kartice uključuju prodaju nekretnine i izlazne naloge portfolija na obe strane. Krive su pre prodaje.",
        ),
    ),
  );
}
function draw() {
  $("#eyebrow").textContent =
    tab === "history"
      ? "USD  /  GODIŠNJI PODACI"
      : "EUR  /  " + p.years + " GOD.  /  MESEČNA SIMULACIJA";
  ({ portfolio, stress, history: historical, property: propertyView })[tab](
    result,
  );
}
$("#nav").onclick = (e) => {
  if (e.target.dataset.tab) {
    tab = e.target.dataset.tab;
    mode = 0;
    for (const k in p) if (p[k] === null) p[k] = cfg.defaults[k];
    build();
  }
};
$("#edit").onclick = () => $("aside").classList.toggle("show");
$("#reset").onclick = () => {
  p = { ...cfg.defaults };
  mode = 0;
  build();
};
$("#open").onclick = () => $("#importer").click();
$("#save").onclick = () =>
  download(
    "kapital-v2.json",
    JSON.stringify({ version: 2, inputs: p }, null, 2),
    "application/json",
  );
$("#importer").onchange = async (e) => {
  try {
    const f = e.target.files[0];
    if (!f || f.size > 16000) throw Error();
    const data = JSON.parse(await f.text());
    if (data.version !== 2 || !data.inputs) throw Error();
    const r = await fetch("/simulate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ op: "history", inputs: data.inputs }),
    });
    if (!r.ok) throw Error();
    p = { ...cfg.defaults, ...data.inputs };
    build();
  } catch {
    $("#error").textContent =
      "Neispravan plan. Za stare planove otvori Stanovanje.";
  } finally {
    e.target.value = "";
  }
};
fetch("/lab-config")
  .then((r) => r.json())
  .then((c) => {
    cfg = c;
    keys = Object.keys(c.assets);
    p = { ...cfg.defaults };
    build();
  })
  .catch(() => ($("#error").textContent = "Nije moguće učitati simulator."));
