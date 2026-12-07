(function () {
  "use strict";
  var S = window.SITE;
  var main = document.getElementById("main");
  var header = document.getElementById("siteHeader");
  var resortById = {};
  S.resorts.forEach(function (r) { resortById[r.id] = r; });
  var chaletById = {};
  S.chalets.forEach(function (c) { chaletById[c.id] = c; });

  var eur = new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
  var num = new Intl.NumberFormat("en-GB");
  function money(v) { return v % 1 ? new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR" }).format(v) : eur.format(v); }
  var TAX = 4.5; // tourist tax, € per guest per night

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* ---------- dates ---------- */
  function iso(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function parseISO(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || "");
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  }
  function defaultDates() {
    var d = new Date(); d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + 14);
    while (d.getDay() !== 6) d.setDate(d.getDate() + 1); // Saturday changeover
    var e = new Date(d); e.setDate(e.getDate() + 7);
    return { arrive: iso(d), depart: iso(e) };
  }
  function nightsBetween(a, b) {
    var A = parseISO(a), B = parseISO(b);
    if (!A || !B) return 0;
    return Math.round((B - A) / 86400000);
  }
  function fmtDate(s) {
    var d = parseISO(s);
    return d ? d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" }) : "";
  }

  /* ---------- routing ---------- */
  function parseHash() {
    var h = location.hash.replace(/^#/, "") || "/";
    var q = {}, path = h, i = h.indexOf("?");
    if (i >= 0) {
      path = h.slice(0, i);
      new URLSearchParams(h.slice(i + 1)).forEach(function (v, k) { q[k] = v; });
    }
    return { parts: path.split("/").filter(Boolean), q: q };
  }
  function qs(o) {
    var p = new URLSearchParams();
    Object.keys(o).forEach(function (k) { if (o[k] !== undefined && o[k] !== "" && o[k] !== null) p.set(k, o[k]); });
    var s = p.toString();
    return s ? "?" + s : "";
  }
  function go(hash) { location.hash = hash; }

  // the visitor's current search, carried between pages
  function trip(q) {
    var d = defaultDates();
    var g = parseInt(q.guests, 10);
    return {
      resort: resortById[q.resort] ? q.resort : "",
      arrive: parseISO(q.arrive) ? q.arrive : d.arrive,
      depart: parseISO(q.depart) ? q.depart : d.depart,
      guests: g >= 1 && g <= 16 ? g : 2
    };
  }

  /* ---------- shared bits ---------- */
  function guestOptions(sel, max) {
    var h = "";
    for (var i = 1; i <= (max || 14); i++) h += '<option value="' + i + '"' + (i === sel ? " selected" : "") + ">" + i + (i === 1 ? " guest" : " guests") + "</option>";
    return h;
  }
  function liftText(m) { return m <= 60 ? "Ski-in / ski-out" : num.format(m) + " m to the lift"; }
  var ICON = '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="none" stroke="#8a6a45"/><path d="M6 10.5l2.6 2.5L14 7.5" fill="none" stroke="#8a6a45" stroke-width="1.4"/></svg>';

  function setNav(which) {
    document.querySelectorAll("[data-nav]").forEach(function (a) { a.classList.toggle("on", a.getAttribute("data-nav") === which); });
    document.getElementById("mainNav").classList.remove("open");
    document.getElementById("menuBtn").setAttribute("aria-expanded", "false");
  }
  function headerOver(on) { header.classList.toggle("home", on); header.classList.toggle("over", on && window.scrollY < 40); header.dataset.over = on ? "1" : ""; }
  window.addEventListener("scroll", function () { if (header.dataset.over) header.classList.toggle("over", window.scrollY < 40); }, { passive: true });

  /* ---------- HOME ---------- */
  function renderHome(q, scrollTo) {
    var t = trip(q);
    var hasSearch = q.resort !== undefined || q.guests !== undefined;
    var list = S.chalets.filter(function (c) {
      return (!t.resort || c.resort === t.resort) && (!hasSearch || c.guests >= t.guests);
    });
    var resortOpts = '<option value="">All resorts</option>' + S.resorts.slice().sort(function (a, b) { return a.name.localeCompare(b.name, "fr"); })
      .map(function (r) { return '<option value="' + r.id + '"' + (r.id === t.resort ? " selected" : "") + ">" + esc(r.name) + "</option>"; }).join("");
    var today = iso(new Date());

    var tiles = S.resorts.map(function (r) {
      var n = S.chalets.filter(function (c) { return c.resort === r.id; }).length;
      return '<button class="tile' + (r.id === t.resort ? " on" : "") + '" data-resort="' + r.id + '" aria-pressed="' + (r.id === t.resort) + '">' +
        '<img src="' + r.img + '" alt="' + esc("Ski area above " + r.name + " in winter") + '" loading="lazy" width="800" height="600">' +
        '<span class="t-in"><strong>' + esc(r.name) + "</strong><span>Up to " + num.format(r.top) + " m · " + n + (n === 1 ? " chalet" : " chalets") + "</span></span></button>";
    }).join("");

    var cards = list.map(function (c) {
      var r = resortById[c.resort];
      return '<a class="card" href="#/chalet/' + c.id + qs({ arrive: t.arrive, depart: t.depart, guests: t.guests, resort: t.resort }) + '">' +
        '<div class="ph"><img src="' + c.card + '" alt="' + esc(c.photos[0].alt) + '" loading="lazy" width="800" height="600">' +
        (c.lift <= 60 ? '<span class="badge">Ski-in / ski-out</span>' : "") + "</div>" +
        '<div class="meta"><div class="where">' + esc(r.name) + " · France</div><h3>" + esc(c.name) + "</h3>" +
        '<div class="facts">' + c.bed + " bedrooms · " + c.guests + " guests · " + liftText(c.lift) + "</div>" +
        '<div class="price">From <b>' + eur.format(c.week) + "</b> / week</div></div></a>";
    }).join("");
    if (!list.length) cards = '<div class="empty"><p>No chalet matches, try another resort</p><button class="linkbtn" id="clearSearch">Show all chalets</button></div>';

    var label = (t.resort ? resortById[t.resort].name : "All resorts") + (hasSearch ? " · " + t.guests + (t.guests === 1 ? " guest" : " guests") + " or more" : "");

    main.innerHTML =
      '<section class="hero">' +
        '<img src="img/hero.jpg" alt="Small timber chalet in deep fresh snow below sunlit mountains and a clear blue sky" width="2800" height="1867" fetchpriority="high">' +
        '<div class="wrap hero-in"><p class="eyebrow">Winter 2026 – 2027 · French Alps</p>' +
        "<h1>Chalets in the French Alps, <em>chosen one by one</em></h1></div>" +
        '<form class="search" id="searchForm" role="search" aria-label="Find a chalet">' +
          '<div class="field"><label for="sResort">Resort</label><select id="sResort" name="resort">' + resortOpts + "</select></div>" +
          '<div class="field"><label for="sArrive">Arrival</label><input type="date" id="sArrive" name="arrive" min="' + today + '" value="' + t.arrive + '"></div>' +
          '<div class="field"><label for="sDepart">Departure</label><input type="date" id="sDepart" name="depart" min="' + today + '" value="' + t.depart + '"></div>' +
          '<div class="field"><label for="sGuests">Guests</label><select id="sGuests" name="guests">' + guestOptions(t.guests, 14) + "</select></div>" +
          '<button class="btn" type="submit">Search</button>' +
        "</form>" +
        '<div class="hero-credit">Photo: <a href="' + S.hero.link + '" target="_blank" rel="noopener noreferrer">' + esc(S.hero.credit) + "</a> / Unsplash</div>" +
      "</section>" +
      '<section class="section wrap" id="resorts"><div class="sec-head"><h2>Twelve resorts, from Chamonix to the Oisans</h2><p>Pick a resort to see its chalets. Each one has been visited, photographed and lived in by our team.</p></div>' +
        '<div class="resorts">' + tiles + "</div></section>" +
      '<section class="section wrap" id="results" aria-live="polite"><div class="sec-head"><h2>Our chalets</h2><p>Weekly stays, Saturday to Saturday. Chef, driver and ski passes on request.</p></div>' +
        '<div class="results-bar"><span>' + list.length + (list.length === 1 ? " chalet" : " chalets") + " · " + esc(label) + "</span>" +
        (t.resort || hasSearch ? '<button class="chip" id="resetChip">Clear filters ✕</button>' : "") + "</div>" +
        '<div class="grid">' + cards + "</div>" +
        '<div class="promise"><div><h3>Inspected in person</h3><p>Every chalet is visited before it joins the collection, and again each season.</p></div>' +
        "<div><h3>A host in the resort</h3><p>Someone who knows the house meets you on arrival and is a call away all week.</p></div>" +
        "<div><h3>Everything arranged</h3><p>Chef, ski passes, instructors and transfers, booked before you arrive.</p></div></div>" +
      "</section>";

    document.getElementById("searchForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.target;
      var a = f.arrive.value, d = f.depart.value;
      if (nightsBetween(a, d) < 1) { var x = parseISO(a) || new Date(); x.setDate(x.getDate() + 7); d = iso(x); }
      go("#/" + qs({ resort: f.resort.value, arrive: a, depart: d, guests: f.guests.value, s: "results" }));
    });
    main.querySelectorAll(".tile").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-resort");
        go("#/" + qs({ resort: id === t.resort ? "" : id, arrive: t.arrive, depart: t.depart, guests: hasSearch ? t.guests : "", s: "results" }));
      });
    });
    var clear = document.getElementById("clearSearch") || null;
    var chip = document.getElementById("resetChip");
    [clear, chip].forEach(function (b) { if (b) b.addEventListener("click", function () { go("#/" + qs({ s: "results" })); }); });

    headerOver(true);
    setNav("chalets");
    if (scrollTo) {
      var el = document.getElementById(scrollTo);
      if (el) requestAnimationFrame(function () { el.scrollIntoView({ block: "start" }); window.scrollBy(0, -80); });
    }
  }

  /* ---------- DETAILS ---------- */
  function priceLines(c, t) {
    var n = nightsBetween(t.arrive, t.depart);
    var perNight = Math.round(c.week / 7);
    var stay = perNight * n;
    var tax = Math.round(TAX * t.guests * n * 100) / 100;
    return { n: n, perNight: perNight, stay: stay, clean: c.clean, tax: tax, total: stay + c.clean + tax };
  }
  function linesHTML(p) {
    return '<ul class="lines">' +
      "<li><span>" + eur.format(p.perNight) + " × " + p.n + (p.n === 1 ? " night" : " nights") + "</span><span>" + eur.format(p.stay) + "</span></li>" +
      "<li><span>Cleaning fee</span><span>" + eur.format(p.clean) + "</span></li>" +
      "<li><span>Tourist tax</span><span>" + money(p.tax) + "</span></li>" +
      '<li class="total"><span>Total</span><span>' + money(p.total) + "</span></li></ul>";
  }

  function renderChalet(id, q) {
    var c = chaletById[id];
    if (!c) return renderHome({});
    var r = resortById[c.resort];
    var t = trip(q);
    if (t.guests > c.guests) t.guests = c.guests;
    var today = iso(new Date());
    var g = c.photos;
    var gal = [0, 1, 2, 3, 4].map(function (i) {
      return '<button class="g' + i + '" data-photo="' + i + '" aria-label="Open photo: ' + esc(g[i].caption) + '"><img src="' + g[i].src + '" alt="' + esc(g[i].alt) + '"' + (i ? ' loading="lazy"' : "") + "></button>";
    }).join("");

    main.innerHTML =
      '<div class="wrap">' +
        '<nav class="crumbs" aria-label="Breadcrumb"><a href="#/' + qs({ arrive: t.arrive, depart: t.depart }) + '">Chalets</a> / <a href="#/' + qs({ resort: c.resort, arrive: t.arrive, depart: t.depart, s: "results" }) + '">' + esc(r.name) + "</a> / " + esc(c.name) + "</nav>" +
        '<div class="gallery">' + gal + '<button class="see-all" id="seeAll">See all photos (' + g.length + ")</button></div>" +
        '<div class="d-head"><div><div class="where">' + esc(r.name) + " · Savoie Mont Blanc · " + num.format(c.alt) + " m</div><h1>" + esc(c.name) + "</h1></div></div>" +
        '<div class="d-body"><div>' +
          '<div class="facts-row">' +
            "<div><b>" + c.bed + "</b><span>Bedrooms</span></div>" +
            "<div><b>" + c.bath + "</b><span>Bathrooms</span></div>" +
            "<div><b>" + c.guests + "</b><span>Guests</span></div>" +
            "<div><b>" + num.format(c.area) + "</b><span>m² floor area</span></div>" +
            "<div><b>" + (c.lift <= 60 ? "0" : num.format(c.lift)) + "</b><span>" + (c.lift <= 60 ? "m · ski-in/out" : "m to the lift") + "</span></div>" +
          "</div>" +
          '<div class="prose">' + c.desc.map(function (p) { return "<p>" + esc(p) + "</p>"; }).join("") + "</div>" +
          '<h2 class="d-sub">Amenities</h2><ul class="amen">' + c.amen.map(function (a) { return "<li>" + ICON + esc(a) + "</li>"; }).join("") + "</ul>" +
          '<h2 class="d-sub">The resort</h2>' +
          '<div class="resort-box"><img src="' + r.img + '" alt="' + esc("The ski area of " + r.name) + '" loading="lazy"><div><h3>' + esc(r.name) + "</h3><p>" + esc(r.blurb) + "</p>" +
            '<div class="r-stats"><div><b>' + num.format(r.km) + "</b>km of pistes</div><div><b>" + num.format(r.village) + " m</b>village</div><div><b>" + num.format(r.top) + " m</b>top lift</div></div></div></div>" +
        "</div>" +
        '<aside class="book" aria-label="Book this chalet">' +
          '<div class="from">' + eur.format(Math.round(c.week / 7)) + " <small>/ night</small></div>" +
          '<div class="book-fields">' +
            '<div class="bf"><label for="bArrive">Arrival</label><input type="date" id="bArrive" min="' + today + '" value="' + t.arrive + '"></div>' +
            '<div class="bf"><label for="bDepart">Departure</label><input type="date" id="bDepart" min="' + today + '" value="' + t.depart + '"></div>' +
            '<div class="bf full"><label for="bGuests">Guests</label><select id="bGuests">' + guestOptions(t.guests, c.guests) + "</select></div>" +
          "</div>" +
          '<div id="bLines"></div><div id="bWarn"></div>' +
          '<button class="btn" id="bookBtn">Book this chalet</button>' +
          '<p class="note">You won\'t be charged yet</p>' +
        "</aside>" +
      "</div></div>";

    function current() {
      return { arrive: document.getElementById("bArrive").value, depart: document.getElementById("bDepart").value, guests: parseInt(document.getElementById("bGuests").value, 10) };
    }
    function update() {
      var cur = current(), p = priceLines(c, cur), ok = p.n >= 1;
      document.getElementById("bLines").innerHTML = ok ? linesHTML(p) : "";
      document.getElementById("bWarn").innerHTML = ok ? "" : '<p class="warn">Choose a departure date after your arrival.</p>';
      document.getElementById("bookBtn").disabled = !ok;
      // keep the URL in step without adding history entries
      history.replaceState(null, "", "#/chalet/" + c.id + qs({ arrive: cur.arrive, depart: cur.depart, guests: cur.guests, resort: q.resort }));
    }
    ["bArrive", "bDepart", "bGuests"].forEach(function (i) { document.getElementById(i).addEventListener("change", update); });
    update();
    document.getElementById("bookBtn").addEventListener("click", function () {
      var cur = current();
      go("#/book/" + c.id + qs({ arrive: cur.arrive, depart: cur.depart, guests: cur.guests, resort: q.resort }));
    });
    main.querySelectorAll("[data-photo]").forEach(function (b) {
      b.addEventListener("click", function () { openViewer(c, +b.getAttribute("data-photo"), b); });
    });
    document.getElementById("seeAll").addEventListener("click", function (e) { openViewer(c, 0, e.currentTarget); });
    headerOver(false);
    setNav("chalets");
  }

  /* ---------- VIEWER ---------- */
  var V = { el: document.getElementById("viewer"), img: document.getElementById("viewerImg"), cap: document.getElementById("viewerCap"), count: document.getElementById("viewerCount"), list: [], i: 0, back: null };
  function showPhoto() {
    var p = V.list[V.i];
    V.img.src = p.src; V.img.alt = p.alt;
    V.cap.textContent = p.caption;
    V.count.textContent = (V.i + 1) + " / " + V.list.length;
    [V.i - 1, V.i + 1].forEach(function (k) { var n = V.list[(k + V.list.length) % V.list.length]; (new Image()).src = n.src; });
  }
  function openViewer(c, i, from) {
    V.list = c.photos; V.i = i; V.back = from;
    V.el.hidden = false; document.body.style.overflow = "hidden";
    showPhoto(); document.getElementById("viewerClose").focus();
  }
  function closeViewer() {
    if (V.el.hidden) return;
    V.el.hidden = true; document.body.style.overflow = "";
    if (V.back) V.back.focus();
  }
  function step(d) { V.i = (V.i + d + V.list.length) % V.list.length; showPhoto(); }
  document.getElementById("viewerPrev").addEventListener("click", function () { step(-1); });
  document.getElementById("viewerNext").addEventListener("click", function () { step(1); });
  document.getElementById("viewerClose").addEventListener("click", closeViewer);
  document.addEventListener("keydown", function (e) {
    if (V.el.hidden) return;
    if (e.key === "Escape") closeViewer();
    else if (e.key === "ArrowLeft") step(-1);
    else if (e.key === "ArrowRight") step(1);
    else if (e.key === "Tab") { // keep focus inside the viewer
      var f = [document.getElementById("viewerClose"), document.getElementById("viewerPrev"), document.getElementById("viewerNext")];
      var k = f.indexOf(document.activeElement);
      e.preventDefault(); f[(k + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus();
    }
  });
  var tx = null;
  V.el.addEventListener("touchstart", function (e) { tx = e.touches[0].clientX; }, { passive: true });
  V.el.addEventListener("touchend", function (e) { if (tx === null) return; var dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1); tx = null; });

  /* ---------- BOOKING ---------- */
  function renderBook(id, q) {
    var c = chaletById[id];
    if (!c) return renderHome({});
    var r = resortById[c.resort];
    var t = trip(q);
    if (t.guests > c.guests) t.guests = c.guests;
    var p = priceLines(c, t);
    if (p.n < 1) { var x = parseISO(t.arrive); x.setDate(x.getDate() + 7); t.depart = iso(x); p = priceLines(c, t); }

    main.innerHTML =
      '<div class="wrap"><nav class="crumbs" aria-label="Breadcrumb"><a href="#/chalet/' + c.id + qs({ arrive: t.arrive, depart: t.depart, guests: t.guests, resort: q.resort }) + '">← Back to ' + esc(c.name) + "</a></nav>" +
      '<div class="bk"><div>' +
        "<h1>Request your stay</h1>" +
        '<p class="lead">Tell us who is coming. Your host will call within the hour to arrange the chef, ski passes and your arrival.</p>' +
        '<form class="form" id="bookForm" novalidate autocomplete="on">' +
          '<div><label for="fFirst">First name</label><input id="fFirst" name="given-name" autocomplete="given-name" required></div>' +
          '<div><label for="fLast">Last name</label><input id="fLast" name="family-name" autocomplete="family-name" required></div>' +
          '<div class="full"><label for="fEmail">Email</label><input id="fEmail" type="email" name="email" autocomplete="email" required></div>' +
          '<div class="full"><label for="fPhone">Phone</label><input id="fPhone" type="tel" name="tel" autocomplete="tel" required></div>' +
          '<div class="full" id="fErr" aria-live="polite"></div>' +
          '<div class="full"><button class="btn" type="submit" id="confirmBtn">Confirm booking</button></div>' +
          '<p class="full privacy">No payment is taken now. Your details stay on this device.</p>' +
        "</form></div>" +
        '<aside class="summary"><img src="' + c.card + '" alt="' + esc(c.photos[0].alt) + '"><div class="s-in">' +
          '<div class="where">' + esc(r.name) + "</div><h2>" + esc(c.name) + "</h2>" +
          '<ul class="lines"><li><span>Arrival</span><span>' + fmtDate(t.arrive) + "</span></li><li><span>Departure</span><span>" + fmtDate(t.depart) + "</span></li><li><span>Guests</span><span>" + t.guests + "</span></li></ul>" +
          linesHTML(p) + "</div></aside>" +
      "</div></div>";

    var form = document.getElementById("bookForm");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var bad = Array.prototype.filter.call(form.querySelectorAll("input"), function (i) { return !i.checkValidity() || !i.value.trim(); });
      if (bad.length) {
        document.getElementById("fErr").innerHTML = '<p class="warn">' + (bad[0].id === "fEmail" ? "Please enter a valid email address." : "Please fill in every field.") + "</p>";
        bad[0].focus();
        return;
      }
      // Nothing is sent anywhere. Show the availability check, then the final page.
      document.getElementById("confirmBtn").disabled = true;
      var ov = document.createElement("div");
      ov.className = "checking"; ov.setAttribute("role", "status");
      ov.innerHTML = '<div class="spinner"></div><p>Checking availability</p><small>' + esc(c.name) + " · " + fmtDate(t.arrive) + "</small>";
      document.body.appendChild(ov);
      setTimeout(function () { ov.remove(); go("#/message"); }, 2000);
    });
    headerOver(false);
    setNav("chalets");
  }

  /* ---------- MESSAGE ---------- */
  var snowStop = null;
  function renderMessage() {
    document.body.classList.add("night");
    main.innerHTML =
      '<section class="night-scene"><div class="stars"></div><canvas id="snow" aria-hidden="true"></canvas>' +
      '<svg class="ridge" viewBox="0 0 1440 360" preserveAspectRatio="xMidYMax slice" aria-hidden="true">' +
        '<path d="M0 360 L0 165 L55 202 L111 246 L166 187 L222 172 L277 80 L332 96 L388 171 L443 186 L498 211 L554 217 L609 130 L665 148 L720 95 L775 131 L831 183 L886 208 L942 174 L997 150 L1052 149 L1108 91 L1163 166 L1218 214 L1274 219 L1329 173 L1385 114 L1440 61 L1440 360Z" fill="#b9c8e6" opacity=".5"/>' +
        '<path d="M0 360 L0 281 L42 267 L85 235 L127 226 L169 199 L212 256 L254 263 L296 299 L339 249 L381 229 L424 243 L466 227 L508 256 L551 275 L593 272 L635 264 L678 231 L720 222 L762 178 L805 225 L847 281 L889 298 L932 269 L974 231 L1016 182 L1059 244 L1101 232 L1144 272 L1186 279 L1228 272 L1271 253 L1313 184 L1355 238 L1398 266 L1440 281 L1440 360Z" fill="#f4f7fd"/>' +
      "</svg>" +
      '<div class="msg"><div class="to">Toufik,</div>' +
        "<h1>I can’t believe you are <em>not coming</em> with your cousins.</h1>" +
        "<p>The chalet is booked, the fire is lit, and there is one empty bed with your name on it.</p>" +
        '<a href="#/">Back to the chalets</a></div></section>';
    snowStop = startSnow(document.getElementById("snow"));
    document.title = "Toufik,";
    window.scrollTo(0, 0);
  }
  function startSnow(cv) {
    var ctx = cv.getContext("2d"), W, H, flakes = [], raf, dpr = Math.min(window.devicePixelRatio || 1, 2);
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function size() {
      W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = Math.round(Math.min(260, W * H / 5200));
      while (flakes.length < n) flakes.push(flake(true));
      flakes.length = n;
    }
    function flake(any) {
      var z = Math.random();
      return { x: Math.random() * W, y: any ? Math.random() * H : -10, r: .6 + z * 2.6, v: .35 + z * 1.25, d: Math.random() * 6.28, o: .35 + z * .6 };
    }
    function frame() {
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        f.y += f.v; f.d += .01; f.x += Math.sin(f.d) * .45 + .15;
        if (f.y > H + 6) { flakes[i] = flake(false); continue; }
        if (f.x > W + 6) f.x = -6;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fillStyle = "rgba(255,255,255," + f.o + ")"; ctx.fill();
      }
      if (!reduce) raf = requestAnimationFrame(frame);
    }
    size(); frame();
    window.addEventListener("resize", size);
    return function () { cancelAnimationFrame(raf); window.removeEventListener("resize", size); };
  }

  /* ---------- simple pages ---------- */
  function renderInfo(which) {
    var html;
    if (which === "services") {
      html = "<h1>Services</h1><p>A chalet is only half the holiday. Our resort teams take care of the rest, before you arrive and all through the week.</p>" +
        '<div class="svc"><div><h3>Private chef</h3><p>Breakfast, afternoon tea and dinner, or just one celebration night.</p></div>' +
        "<div><h3>Ski passes and lessons</h3><p>Passes waiting in the chalet; instructors who meet you at the door.</p></div>" +
        "<div><h3>Transfers</h3><p>Chauffeured cars from Geneva, Lyon or Chambéry, and a driver in the resort.</p></div>" +
        "<div><h3>Wellness</h3><p>Massage and yoga in the chalet, after a long day on the mountain.</p></div></div>";
      setNav("services");
    } else if (which === "contact") {
      html = "<h1>Contact</h1><p>Our concierge team answers seven days a week, from 8 am to 10 pm. Tell us your dates and who is coming, and we will suggest three chalets that fit.</p>" +
        '<div class="svc"><div><h3>By phone</h3><p>Paris office, Monday to Sunday</p></div><div><h3>In the resorts</h3><p>Courchevel · Megève · Val d\'Isère · Chamonix</p></div></div>';
      setNav("contact");
    } else {
      renderHome({}, "resorts");
      setNav("resorts");
      return;
    }
    main.innerHTML = '<div class="wrap info">' + html + "</div>";
    headerOver(false);
  }

  /* ---------- credits ---------- */
  (function credits() {
    var h = "<h4>Home</h4><p>Hero: <a href=\"" + S.hero.link + "\" target=\"_blank\" rel=\"noopener noreferrer\">" + esc(S.hero.credit) + "</a> on Unsplash</p>";
    h += "<h4>Resorts</h4><p>" + S.resorts.map(function (r) {
      return esc(r.name) + ': <a href="' + r.credit.link + '" target="_blank" rel="noopener noreferrer">' + esc(r.credit.credit) + "</a>" + (r.credit.src === "Unsplash" ? "" : " (" + esc(r.credit.src) + ")");
    }).join(" · ") + "</p>";
    S.chalets.forEach(function (c) {
      var seen = {}, names = [];
      c.photos.forEach(function (p) { if (!seen[p.credit]) { seen[p.credit] = 1; names.push('<a href="' + p.link + '" target="_blank" rel="noopener noreferrer">' + esc(p.credit) + "</a>"); } });
      h += "<h4>" + esc(c.name) + "</h4><p>" + names.join(", ") + "</p>";
    });
    h += "<p style=\"margin-top:14px\">Photos from Unsplash under the Unsplash License, except where noted.</p>";
    document.getElementById("credits").innerHTML = h;
  })();

  /* ---------- router ---------- */
  function route() {
    if (snowStop) { snowStop(); snowStop = null; }
    document.body.classList.remove("night");
    document.title = "Maison Altière · Chalets in the French Alps";
    closeViewer();
    var h = parseHash(), p = h.parts;
    if (p[0] === "chalet" && p[1]) renderChalet(p[1], h.q);
    else if (p[0] === "book" && p[1]) renderBook(p[1], h.q);
    else if (p[0] === "message") renderMessage();
    else if (p[0] === "resorts" || p[0] === "services" || p[0] === "contact") renderInfo(p[0]);
    else renderHome(h.q, h.q.s);
    if (!h.q.s && p[0] !== "resorts") window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
  }
  document.getElementById("menuBtn").addEventListener("click", function () {
    var n = document.getElementById("mainNav"), open = !n.classList.contains("open");
    n.classList.toggle("open", open); this.setAttribute("aria-expanded", String(open));
  });
  window.addEventListener("hashchange", route);
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  route();
})();
