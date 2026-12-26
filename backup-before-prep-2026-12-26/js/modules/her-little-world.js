import { makeId, safeHttpUrl, storage } from "./storage.js";

const KEY = "nosso-cantinho:her-little-world:v1";
const seed = {
  movies: [
    { id: "the-craft", title: "The Craft", year: "1996", description: "Uma nova aluna se aproxima de três colegas fascinadas por bruxaria; juntas, elas descobrem o poder e as consequências de seus rituais.", image: "https://ogre.natalie.mu/media/ex/film/113652/flyer_1.jpg?imdensity=1&imwidth=640", link: "https://www.sonypictures.com/movies/thecraft" },
    { id: "paranorman", title: "ParaNorman", year: "2012", description: "Norman consegue falar com os mortos e precisa proteger sua cidade de uma antiga maldição.", image: "https://image.tmdb.org/t/p/original/sDtteGUArji5MHew8egaUooTcxf.jpg", link: "https://www.focusfeatures.com/article/two__years_in_the_making?film=paranorman" },
    { id: "high-school-musical", title: "High School Musical (HSM)", year: "2006", description: "Troy e Gabriella desafiam as expectativas da escola quando decidem fazer uma audição para o musical.", image: "https://lumiere-a.akamaihd.net/v1/images/p_highschoolmusical_19752_5d68fbc2.jpeg?region=0%2C0%2C540%2C810", link: "https://movies.disney.com/high-school-musical" },
    { id: "marcas-de-uma-maldicao", title: "Marcas de uma Maldição", year: "A confirmar", description: "Título preservado como enviado. A obra correspondente ainda precisa ser identificada para confirmar pôster, ano e link.", image: "", link: "" },
    { id: "scooby-doo", title: "Scooby-Doo", year: "2002", description: "Um filme de referência da franquia; ela gosta de qualquer filme do Scooby-Doo.", image: "https://www.impawards.com/2002/posters/scooby_doo_ver2_xxlg.jpg", link: "https://www.youtube.com/watch?v=jk9AvHa2FHY" },
  ],
  actors: [
    { id: "china-anne-mcclain", name: "China Anne McClain", bio: "Atriz e cantora norte-americana que começou a atuar ainda criança, com trabalhos na televisão, no cinema e na música.", works: "A.N.T. Farm · Black Lightning · Daddy’s Little Girls", image: "https://upload.wikimedia.org/wikipedia/commons/f/f7/China_Anne_McClain_2011.jpg", link: "https://www.broadway.com/buzz/stars/china-anne-mcclain/profile/" },
    { id: "sofia-carson", name: "Sofia Carson", bio: "Atriz e cantora norte-americana, conhecida por papéis em produções juvenis e dramas românticos.", works: "Descendants · Purple Hearts · Carry-On", image: "https://images.plex.tv/photo?scale=1&size=large-1920&url=https%3A%2F%2Fmetadata-static.plex.tv%2F6%2Fpeople%2F69e722b0e4b14a71430af07c5841f92b.jpg", link: "https://www.netflix.com/tudum/articles/purple-hearts-sofia-carson-interview" },
    { id: "ross-lynch", name: "Ross Lynch", bio: "Ator, cantor e músico norte-americano que ganhou destaque em séries e filmes musicais para o público jovem.", works: "Austin & Ally · Teen Beach Movie · Chilling Adventures of Sabrina", image: "https://image.tmdb.org/t/p/original/AlCEYF6SbZtCoOWBkVZvzdufMjs.jpg", link: "https://www.laphil.com/people/ross-lynch" },
    { id: "kim-moo-yul", name: "Kim Moo-yul", bio: "Ator sul-coreano de cinema, televisão e teatro, conhecido por papéis em dramas e thrillers.", works: "The Gangster, the Cop, the Devil · Forgotten · Juvenile Justice", image: "https://resizing.flixster.com/-XZAfHZM39UwaGJIFWKAE8fS0ak%3D/v3/t/assets/GNLZZGG002EV5GN.jpg", link: "https://www.koreaherald.com/article/10788235" },
    { id: "dove-cameron", name: "Dove Cameron", bio: "Atriz e cantora norte-americana que interpretou personagens marcantes em séries e filmes musicais.", works: "Liv and Maddie · Descendants · Schmigadoon!", image: "https://storage.googleapis.com/endurance-apps-liip/media/cache/disney_no_filter_grid_fs/5a3933c96267e56a9b406013", link: "https://snapshot.apple.com/us/person/6621240755" },
    { id: "corbin-bleu", name: "Corbin Bleu", bio: "Ator, cantor e dançarino norte-americano, com trabalhos em cinema, televisão e teatro musical.", works: "High School Musical · Jump In! · Catch That Kid", image: "https://images.squarespace-cdn.com/content/v1/5393fcdee4b0001168cc1f3d/1402373178614-NWL4CME07H0KKR5OP7N2/Corbin%2BBleu.jpg?format=1500w", link: "https://www.hollywoodbowl.com/people/corbin-bleu" },
  ],
  books: [
    { id: "misterio-cinco-estrelas", title: "O Mistério do Cinco Estrelas", author: "Marcos Rey", description: "Léo, mensageiro de um hotel cinco estrelas, vê um cadáver no quarto 222 e começa a investigar uma trama perigosa.", image: "https://images.squarespace-cdn.com/content/v1/5ccb050e809d8e130ff3433f/1595176089655-I47ZOUCJ9WOAO3BBVDAP/o-misterio-do-cinco-estrelas.jpg", link: "https://grupoeditorialglobal.com.br/catalogos/livro/?id=2638" },
    { id: "carrie-a-estranha", title: "Carrie, a Estranha", author: "Stephen King", description: "Isolada e reprimida, Carrie sofre com a crueldade dos colegas enquanto descobre que consegue mover objetos com a mente.", image: "https://ciadasletras.vtexassets.com/arquivos/ids/193234/cdl-9788581050362.jpg?v=639192116482130000", link: "https://www.companhiadasletras.com.br/9788581050362-carrie--a-estranha/p" },
    { id: "escola-bem-mal", title: "A Escola do Bem e do Mal", author: "Soman Chainani", description: "Sophie e Agatha são levadas a uma escola lendária onde jovens aprendem a se tornar heróis ou vilões dos contos.", image: "https://down-br.img.susercontent.com/file/2e391acc1afa613bbfe050890c53d0bb", link: "https://books.google.com/books/about/A_Escola_do_Bem_e_do_Mal.html?id=a6a3BAAAQBAJ" },
  ],
};

function paragraph(text, className) {
  const node = document.createElement("p");
  if (className) node.className = className;
  node.textContent = text;
  return node;
}

function makeMedia(imageUrl, alt, ornament) {
  const media = document.createElement("div");
  media.className = "little-card-media";
  const symbol = document.createElement("span");
  symbol.className = "little-card-ornament";
  symbol.setAttribute("aria-hidden", "true");
  symbol.textContent = ornament;
  media.append(symbol);
  const safeImage = safeHttpUrl(imageUrl);
  if (safeImage) {
    const image = document.createElement("img");
    image.src = safeImage;
    image.alt = alt;
    image.loading = "lazy";
    image.addEventListener("error", () => image.remove(), { once: true });
    media.append(image);
  }
  return media;
}

function makeSourceLink(label, url) {
  const safe = safeHttpUrl(url);
  if (!safe) return null;
  const link = document.createElement("a");
  link.className = "little-card-link";
  link.href = safe;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = `${label} ↗`;
  return link;
}

function removeButton(item, remove) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "taste-remove little-remove";
  button.setAttribute("aria-label", `Remover ${item.title || item.name}`);
  button.textContent = "×";
  button.addEventListener("click", () => remove(item.id));
  return button;
}

export function initHerLittleWorld() {
  const moviesRoot = document.querySelector("#little-movies");
  const actorsRoot = document.querySelector("#little-actors");
  const booksRoot = document.querySelector("#little-books");
  if (!moviesRoot || !actorsRoot || !booksRoot) return;

  const saved = storage.read(KEY, null);
  const data = {
    movies: Array.isArray(saved?.movies) ? saved.movies : seed.movies.map((item) => ({ ...item })),
    actors: Array.isArray(saved?.actors) ? saved.actors : seed.actors.map((item) => ({ ...item })),
    books: Array.isArray(saved?.books) ? saved.books : seed.books.map((item) => ({ ...item })),
  };
  if (!saved || typeof saved !== "object") storage.write(KEY, data);
  const persist = () => storage.write(KEY, data);
  const setStatus = (type, message, error = false) => {
    const statusName = { movies: "movie", actors: "actor", books: "book" }[type];
    const status = document.querySelector(`#little-${statusName}-status`);
    if (!status) return;
    status.textContent = message;
    status.dataset.kind = error ? "error" : "success";
  };

  function renderMovies() {
    moviesRoot.replaceChildren();
    data.movies.forEach((movie) => {
      const card = document.createElement("article"); card.className = "little-card movie-card";
      card.append(makeMedia(movie.image, `Pôster de ${movie.title}`, "✦"));
      const body = document.createElement("div"); body.className = "little-card-body";
      const year = document.createElement("span"); year.className = "little-card-meta"; year.textContent = movie.year ? `FILM · ${movie.year}` : "FILM";
      const title = document.createElement("h4"); title.textContent = movie.title;
      body.append(year, title, paragraph(movie.description));
      const link = makeSourceLink("conhecer o filme", movie.link); if (link) body.append(link);
      card.append(body, removeButton(movie, (id) => { data.movies = data.movies.filter((item) => item.id !== id); persist(); renderMovies(); }));
      moviesRoot.append(card);
    });
  }

  function renderActors() {
    actorsRoot.replaceChildren();
    data.actors.forEach((actor) => {
      const card = document.createElement("article"); card.className = "little-card actor-card";
      card.append(makeMedia(actor.image, `Fotografia de ${actor.name}`, "♡"));
      const body = document.createElement("div"); body.className = "little-card-body";
      const title = document.createElement("h4"); title.textContent = actor.name;
      const bio = paragraph(actor.bio);
      const works = document.createElement("p"); works.className = "little-card-works"; works.textContent = actor.works;
      body.append(title, bio, works);
      const link = makeSourceLink("conhecer", actor.link); if (link) body.append(link);
      card.append(body, removeButton(actor, (id) => { data.actors = data.actors.filter((item) => item.id !== id); persist(); renderActors(); }));
      actorsRoot.append(card);
    });
  }

  function renderBooks() {
    booksRoot.replaceChildren();
    data.books.forEach((book) => {
      const card = document.createElement("article"); card.className = "little-card book-card";
      card.append(makeMedia(book.image, `Capa de ${book.title}`, "❧"));
      const body = document.createElement("div"); body.className = "little-card-body";
      const title = document.createElement("h4"); title.textContent = book.title;
      const author = document.createElement("span"); author.className = "little-card-meta"; author.textContent = `by ${book.author}`;
      body.append(title, author, paragraph(book.description));
      const link = makeSourceLink("conhecer o livro", book.link); if (link) body.append(link);
      card.append(body, removeButton(book, (id) => { data.books = data.books.filter((item) => item.id !== id); persist(); renderBooks(); }));
      booksRoot.append(card);
    });
  }

  function bindForm(type, formId, requiredFields, build, render) {
    const form = document.querySelector(`#${formId}`);
    if (!form) return;
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const values = Object.fromEntries(new FormData(form).entries());
      for (const field of requiredFields) {
        if (!String(values[field] || "").trim()) { setStatus(type, "Preencha os campos obrigatórios.", true); return; }
      }
      for (const field of ["link", "image"]) {
        if (String(values[field] || "").trim() && !safeHttpUrl(String(values[field]).trim())) { setStatus(type, "Os links precisam começar com http:// ou https://.", true); return; }
        values[field] = safeHttpUrl(String(values[field] || "").trim());
      }
      const item = build(values);
      data[type].unshift({ id: makeId(), ...item });
      persist(); render(); form.reset();
      setStatus(type, `${item.title || item.name} foi adicionado(a).`);
    });
  }

  bindForm("movies", "little-movie-form", ["title", "description"], (v) => ({ title: v.title.trim(), year: v.year.trim(), description: v.description.trim(), image: v.image, link: v.link }), renderMovies);
  bindForm("actors", "little-actor-form", ["name", "bio", "works"], (v) => ({ name: v.name.trim(), bio: v.bio.trim(), works: v.works.trim(), image: v.image, link: "" }), renderActors);
  bindForm("books", "little-book-form", ["title", "author", "description"], (v) => ({ title: v.title.trim(), author: v.author.trim(), description: v.description.trim(), image: v.image, link: v.link }), renderBooks);
  renderMovies(); renderActors(); renderBooks();
}
