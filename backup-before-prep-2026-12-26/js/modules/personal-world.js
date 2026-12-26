const categories = [
  {
    id: "singers", title: "Cantores favoritos", icon: "🎧",
    items: ["Eminem", "Travis Scott", "Post Malone", "Central Cee"],
  },
  {
    id: "songs", title: "Músicas favoritas", icon: "♫",
    items: ["The Real Slim Shady", "SDP Interlude", "Circles", "Sprinter"],
  },
  {
    id: "screen", title: "Filmes e séries favoritos", icon: "✦",
    items: [
      { name: "Batman: O Cavaleiro das Trevas Ressurge", image: "https://moviepostermexico.com/cdn/shop/products/dark_knight_rises_xxlg_1600x.jpg?v=1571176539" },
      { name: "As Aventuras de Tintim (2011)", image: "https://flxt.tmsimg.com/assets/p8493682_p_v8_bc.jpg" },
      "Homem de Ferro (2010)",
      { name: "O Espetacular Homem-Aranha", image: "https://www.hollywoodchicago.com/sites/default/files/theamazingspiderman.jpg" },
      "The Flash (2014)",
      "Velozes & Furiosos",
    ],
  },
  {
    id: "actors", title: "Atores favoritos", icon: "☆",
    items: [
      "Christian Bale",
      { name: "Tom Holland", image: "https://image.tmdb.org/t/p/original/v8XswHtSvEscinZVxhTpYZ1KgIS.jpg" },
      "Adam Sandler",
      { name: "Andrew Garfield", image: "https://www.hollywoodchicago.com/sites/default/files/theamazingspiderman.jpg" },
      "Paul Walker", "Vin Diesel", "Chris Evans",
    ],
  },
  {
    id: "games", title: "Jogos favoritos", icon: "🎮",
    items: ["Spider-Man", "God of War", "GTA", "Rainbow Six Siege", "Fortnite", "Mortal Kombat", "Minecraft", "Red Dead Redemption"],
  },
  {
    id: "heroes", title: "Heróis e anti-heróis favoritos", icon: "✧",
    items: [
      "Deadpool",
      { name: "Spider-Man", image: "https://www.hollywoodchicago.com/sites/default/files/theamazingspiderman.jpg" },
      { name: "Batman", image: "https://moviepostermexico.com/cdn/shop/products/dark_knight_rises_xxlg_1600x.jpg?v=1571176539" },
      "Iron Man", "Capitão América",
    ],
  },
];

function makeItem(item, categoryIcon) {
  const value = typeof item === "string" ? { name: item, image: "" } : item;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "personal-item";
  button.setAttribute("aria-pressed", "false");
  button.setAttribute("aria-label", `Destacar ${value.name}`);

  const art = document.createElement("span");
  art.className = `personal-item-art${value.image ? " has-image" : ""}`;
  art.setAttribute("aria-hidden", "true");
  const ornament = document.createElement("span");
  ornament.className = "personal-item-ornament";
  ornament.textContent = categoryIcon;
  art.append(ornament);
  if (value.image) {
    const image = document.createElement("img");
    image.src = value.image;
    image.alt = "";
    image.loading = "lazy";
    image.addEventListener("error", () => { image.remove(); art.classList.remove("has-image"); }, { once: true });
    art.append(image);
  }

  const name = document.createElement("span");
  name.className = "personal-item-name";
  name.textContent = value.name;
  const mark = document.createElement("span");
  mark.className = "personal-item-mark";
  mark.setAttribute("aria-hidden", "true");
  mark.textContent = "♡";
  button.append(art, name, mark);
  button.addEventListener("click", () => {
    const selected = button.getAttribute("aria-pressed") !== "true";
    button.setAttribute("aria-pressed", String(selected));
    button.classList.toggle("is-highlighted", selected);
  });
  return button;
}

export function initPersonalWorld() {
  const root = document.querySelector("#personal-world-grid");
  if (!root) return;
  const fragment = document.createDocumentFragment();

  categories.forEach((category) => {
    const card = document.createElement("article");
    card.className = "personal-category-card";
    card.dataset.category = category.id;

    const heading = document.createElement("div");
    heading.className = "personal-category-heading";
    const icon = document.createElement("span");
    icon.className = "personal-category-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = category.icon;
    const copy = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = category.title;
    copy.append(title);
    const sparkle = document.createElement("span");
    sparkle.className = "personal-category-sparkle";
    sparkle.setAttribute("aria-hidden", "true");
    sparkle.textContent = "✧";
    heading.append(icon, copy, sparkle);

    const items = document.createElement("div");
    items.className = "personal-items";
    category.items.forEach((item) => items.append(makeItem(item, category.icon)));
    card.append(heading, items);
    fragment.append(card);
  });

  root.replaceChildren(fragment);
}
