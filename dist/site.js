const get = (id) => document.getElementById(id);
const factions = [
  {
    name: "Привид", base: "Адмінка", trader: "Сівий", photos: "ghost",
    story: "До аварії ПВК охороняла об’єкти комплексу. Коли командування втекло, бійці залишилися в Секторі й стали автономною групою. Перші документи про Дослід №27 вони знайшли на Юпітері.",
    goal: "Знищити породження Сектора й не дати результатам експериментів потрапити на Велику землю.",
    relations: "Ворогують із хіміками після відновлення Досліду №27. Напружені відносини з Бандитами, нейтральні — з Вільними.",
    dress: {
      label: "Доступні камуфляжі", allowed: "Мультикам, MTP, піксель та інші.",
      required: ["Верх і низ в одному камуфляжі", "Броня та шолом"],
    },
    alt: ["Пісочний шолом і піксельний камуфляж", "Шолом, MultiCam і синя нашивка «Привид»"],
  },
  {
    name: "Х.І.М.І.К.", base: "Цитадель", trader: "Менделєєв", photos: "chemist",
    story: "Хіміки охороняли комплекс і допомагали проводити Дослід №27. Після аварії вони відновили дослід із матеріалами лабораторії Г7 на Цитаделі.",
    goal: "Вивчити породження Сектора й використати їхні властивості, щоб дати світу нові можливості.",
    relations: "Ворогують із «Привидом». Із Бандитами та Вільними відносини нейтральні.",
    dress: {
      label: "Доступні камуфляжі", allowed: "Флектарн, DPM, «Хижак» та інші.",
      required: ["Верх і низ в одному камуфляжі", "Броня, без шолома", "Протигаз або респіратор, прикріплений до спорядження"],
    },
    alt: ["Хімік у камуфляжі з коричневим бафом", "Хімік у капюшоні та протигазі"],
  },
  {
    name: "Бандити", base: "Бар на Околицях", trader: "Лис", photos: "bandit",
    story: "Лис із групою колишніх бійців «Привида» відкрив бар на Околицях. Згодом вони очолили Бандитів, а Лис залишився барменом.",
    goal: "Заробіток і нажива. За ігровими правилами Бандити можуть грабувати живих персонажів.",
    relations: "Напружені відносини з «Привидом» і Вільними. З хіміками відносини нейтральні.",
    alt: ["Бандит у кепці, оливковій куртці й чорних спортивних штанах", "Бандит у чорній куртці та пісочних черевиках"],
  },
  {
    name: "Вільні", base: "Маяк", trader: "Альона Костянтинівна", photos: "free",
    story: "Кожен, хто потрапляє в Сектор, спочатку стає Вільним. З ними торгує Мобільна наукова експедиція на чолі з Альоною Костянтинівною.",
    goal: "Заробіток і пригоди. Частина Вільних згодом вступає до інших фракцій.",
    relations: "Нейтральні відносини з «Привидом» і хіміками. З Бандитами відносини напружені.",
    dress: {
      label: "Доступний одяг", allowed: "Олива, койот, цивільний одяг і форма радянського зразка.",
      required: ["Без броні та шолома"],
    },
    alt: ["Вільний в оливковій парці з капюшоном і протигазом", "Вільний в оливковій куртці, в’язаній шапці та джинсах"],
  },
];

const factionButtons = factions.map((faction, index) => {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = faction.name;
  button.setAttribute("aria-controls", "faction-panel");
  button.addEventListener("click", () => showFaction(index));
  get("faction-controls").append(button);
  return button;
});

function showFaction(index) {
  const faction = factions[index];
  factionButtons.forEach((button, i) => button.setAttribute("aria-pressed", i === index));
  const copy = document.createElement("div");
  copy.className = "faction-copy";
  const dress = faction.dress ? `<div class="dress-code">
    <h4>Дрескод</h4>
    <p><strong>${faction.dress.label}</strong> ${faction.dress.allowed}</p>
    <h5>Головні атрибути</h5>
    <ul>${faction.dress.required.map((item) => `<li>${item}</li>`).join("")}</ul>
    </div>` : "";
  copy.innerHTML = `<h3>${faction.name}</h3>
    <dl><div><dt>База</dt><dd>${faction.base}</dd></div><div><dt>Торговець</dt><dd>${faction.trader}</dd></div></dl>
    <p>${faction.story}</p>
    <div class="faction-lore">
      <h4>Мета</h4><p>${faction.goal}</p>
      <h4>Відносини</h4><p>${faction.relations}</p>
    </div>${dress}`;
  const outfits = document.createElement("figure");
  outfits.className = "outfits";
  const images = faction.alt.map((alt, i) => [`${faction.photos}-${i + 1}`, alt]);
  for (const [file, alt] of images) {
    const image = new Image();
    image.loading = "lazy";
    image.decoding = "async";
    image.alt = alt;
    image.src = `./assets/${file}.webp`;
    outfits.append(image);
  }
  get("faction-panel").replaceChildren(copy, outfits);
}
showFaction(0);

const mapDialog = get("map-dialog");
const mapScroll = get("map-scroll");
const mapDetail = get("map-detail");
let zoom = 1;
function setZoom(value) {
  const prior = zoom;
  const width = mapScroll.clientWidth;
  const height = mapScroll.clientHeight;
  const centerX = (mapScroll.scrollLeft + width / 2) / prior;
  const centerY = (mapScroll.scrollTop + height / 2) / prior;
  zoom = Math.min(4, Math.max(1, value));
  mapDetail.style.width = `${Math.round(width * zoom)}px`;
  mapScroll.scrollTo(Math.max(0, centerX * zoom - width / 2), Math.max(0, centerY * zoom - height / 2));
  get("zoom-out").disabled = zoom <= 1;
  get("zoom-in").disabled = zoom >= 4;
}
function openMap() {
  if (!mapDetail.hasAttribute("src")) mapDetail.src = "./assets/sector-map-full.webp";
  mapDialog.showModal();
  setZoom(1);
  mapScroll.scrollTo(0, 0);
}
get("open-map").addEventListener("click", openMap);
get("map-image-button").addEventListener("click", openMap);
get("zoom-out").addEventListener("click", () => setZoom(zoom / 1.45));
get("zoom-in").addEventListener("click", () => setZoom(zoom * 1.45));
window.addEventListener("resize", () => { if (mapDialog.open) setZoom(zoom); });

const artifactNames = [
  "Грозова ягода", "Шмат м’яса", "Плівка", "Золота рибка", "Дивна квітка", "Сніданок туриста",
  "Урок праці", "Галька", "Медуза", "Брак", "Виверт", "Колобок",
  "Місячне сяйво", "Порожнявка", "Блиск", "Мамине намисто", "Каплі", "Око",
];
const modelTypes = new Map([[11, "kolobok"], [12, "moon"], [14, "shine"]]);
const itemDialog = get("artifact-dialog");
const photo = get("artifact-photo");
const modelView = get("model-view");
const openModel = get("open-model");
const backPhoto = get("back-photo");
const modelHelp = get("model-help");
let selectedItem = null;
let modelRequest = 0;
const itemSource = (index) => `./assets/artifact-${String(index + 1).padStart(2, "0")}.webp`;
const normalize = (value) => value.toLocaleLowerCase("uk").replace(/[‘’ʼ']/g, "").trim();

function showPhoto() {
  ++modelRequest;
  photo.hidden = false;
  modelView.hidden = true;
  modelView.replaceChildren();
  openModel.hidden = !modelTypes.has(selectedItem);
  openModel.disabled = false;
  openModel.textContent = "Переглянути 3D-ескіз";
  backPhoto.hidden = true;
  modelHelp.hidden = true;
}

function showItem(index) {
  selectedItem = index;
  get("artifact-title").textContent = artifactNames[index];
  photo.src = itemSource(index);
  photo.alt = artifactNames[index];
  showPhoto();
  itemDialog.showModal();
}

const cards = artifactNames.map((name, index) => {
  const card = document.createElement("li");
  const button = document.createElement("button");
  button.type = "button";
  const image = new Image();
  image.src = itemSource(index);
  image.loading = "lazy";
  image.decoding = "async";
  image.alt = "";
  const caption = document.createElement("span");
  caption.textContent = name;
  button.append(image, caption);
  button.addEventListener("click", () => showItem(index));
  card.append(button);
  get("artifact-grid").append(card);
  return card;
});

function filterArtifacts() {
  const query = normalize(get("artifact-search").value);
  let shown = 0;
  cards.forEach((card, index) => {
    const matches = normalize(artifactNames[index]).includes(query);
    card.hidden = !matches;
    if (matches) ++shown;
  });
  get("artifact-count").textContent = shown ? `${shown} з ${cards.length}` : "Збігів немає";
}
get("artifact-search").addEventListener("input", filterArtifacts);
filterArtifacts();

openModel.addEventListener("click", async () => {
  const request = ++modelRequest;
  openModel.disabled = true;
  try {
    const { mountModel } = await import("./artifact-model.js");
    if (request !== modelRequest || !itemDialog.open) return;
    photo.hidden = true;
    modelView.hidden = false;
    openModel.hidden = true;
    backPhoto.hidden = false;
    modelHelp.hidden = false;
    mountModel(modelView, modelTypes.get(selectedItem), artifactNames[selectedItem]);
  } catch {
    if (request !== modelRequest) return;
    showPhoto();
    openModel.textContent = "3D недоступний · повторити";
    openModel.focus();
  }
});
backPhoto.addEventListener("click", () => { showPhoto(); openModel.focus(); });
itemDialog.addEventListener("close", showPhoto);
