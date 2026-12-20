const CATEGORIES = ["Familia", "Trabajo", "Favoritos", "Desconocidos", "EMERGENCIA"];
const STORAGE_KEY = "agenda-contactos-matriz-v1";
const EMERGENCY_SEED_KEY = "agenda-emergencia-quito-v1";
const QUICK_MESSAGES = [
  { label: "Saludar", text: "Hola, ¿cómo estás? Te escribo para saludarte." },
  { label: "Pedir una conversación", text: "Hola, necesito conversar contigo cuando tengas un momento." },
  { label: "Compartir una actualización", text: "Hola, te comparto una actualización. ¿Puedes responderme cuando puedas?" },
  { label: "Coordinar una llamada", text: "Hola, ¿podemos coordinar una llamada?" }
];

const INITIAL_CONTACTS = [
  ["contacto-01", "Ana Pérez", "+593 99 123 4567", "ana.perez@example.com", "Familia", 25, true],
  ["contacto-02", "Luis Changoluisa", "+593 98 234 5678", "luis.changoluisa@example.com", "Familia", 32, false],
  ["contacto-03", "María Torres", "+593 97 345 6789", "maria.torres@example.com", "Familia", 28, false],
  ["contacto-04", "Carlos Mendoza", "+593 96 456 7890", "carlos.mendoza@example.com", "Trabajo", 35, true],
  ["contacto-05", "Sofía Herrera", "+593 95 567 8901", "sofia.herrera@example.com", "Trabajo", 29, false],
  ["contacto-06", "Diego Castillo", "+593 94 678 9012", "diego.castillo@example.com", "Trabajo", 41, false],
  ["contacto-07", "Valentina Ruiz", "+593 93 789 0123", "valentina.ruiz@example.com", "Favoritos", 26, true],
  ["contacto-08", "Andrés López", "+593 92 890 1234", "andres.lopez@example.com", "Favoritos", 38, false],
  ["contacto-09", "Camila Vega", "+593 91 901 2345", "camila.vega@example.com", "Desconocidos", 24, false],
  ["contacto-10", "Mateo Silva", "+593 99 012 3456", "mateo.silva@example.com", "Desconocidos", 30, true]
];

const EMERGENCY_CONTACTS = [
  ["emergencia-quito-ecu911", "ECU 911 - Emergencias nacionales", "911", "", "EMERGENCIA", 0, false],
  ["emergencia-quito-policia", "Policía Nacional - Quito (vía ECU 911)", "911", "", "EMERGENCIA", 0, false],
  ["emergencia-quito-bomberos", "Bomberos Quito - emergencias (vía ECU 911)", "911", "", "EMERGENCIA", 0, false],
  ["emergencia-quito-bomberos-central", "Bomberos Quito - central (ext. 4011/4012)", "+593 2 395 3700", "", "EMERGENCIA", 0, false],
  ["emergencia-quito-eugenio-espejo", "Hospital Eugenio Espejo - emergencias (vía ECU 911)", "911", "", "EMERGENCIA", 0, false],
  ["emergencia-quito-baca-ortiz", "Hospital Pediátrico Baca Ortiz - emergencias (vía ECU 911)", "911", "", "EMERGENCIA", 0, false],
  ["emergencia-quito-cruz-roja", "Cruz Roja - emergencias (vía ECU 911)", "911", "", "EMERGENCIA", 0, false]
];

class ContactRepository {
  constructor(storage = window.localStorage) {
    this.storage = storage;
    this.matrix = this.load();
    if (this.matrix === null) {
      this.matrix = [...INITIAL_CONTACTS, ...EMERGENCY_CONTACTS].map((row) => [...row]);
      this.save();
      this.storage.setItem(EMERGENCY_SEED_KEY, "done");
    } else if (this.storage.getItem(EMERGENCY_SEED_KEY) !== "done") {
      const existingIds = new Set(this.matrix.map((row) => row[0]));
      const emergencyRows = EMERGENCY_CONTACTS
        .filter((row) => !existingIds.has(row[0]))
        .map((row) => [...row]);
      if (emergencyRows.length > 0) {
        this.matrix.push(...emergencyRows);
        this.save();
      }
      this.storage.setItem(EMERGENCY_SEED_KEY, "done");
    }
  }

  load() {
    const saved = this.storage.getItem(STORAGE_KEY);
    if (saved === null) return null;

    const matrix = JSON.parse(saved);
    if (!this.isValidMatrix(matrix)) {
      throw new Error("La base de datos local de contactos tiene un formato inválido.");
    }
    return matrix;
  }

  isValidMatrix(matrix) {
    return Array.isArray(matrix) && matrix.every((row) =>
      Array.isArray(row) && row.length === 7 &&
      typeof row[0] === "string" && typeof row[1] === "string" &&
      typeof row[2] === "string" && typeof row[3] === "string" &&
      CATEGORIES.includes(row[4]) && Number.isInteger(row[5]) &&
      typeof row[6] === "boolean"
    );
  }

  async initialize() {
    const response = await fetch("/api/contacts");
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || "No se pudo cargar la agenda guardada.");
    }

    const stored = await response.json();
    if (
      !stored || typeof stored.initialized !== "boolean" ||
      !this.isValidMatrix(stored.contacts)
    ) {
      throw new Error("El servidor devolvió una matriz de contactos inválida.");
    }
    if (!stored.initialized) {
      await this.persist(this.matrix);
    } else {
      this.matrix = stored.contacts;
      this.save();
    }
  }

  save() {
    this.storage.setItem(STORAGE_KEY, JSON.stringify(this.matrix));
  }

  async persist(matrix) {
    const response = await fetch("/api/contacts", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(matrix)
    });
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || "No se pudieron guardar los contactos.");
    }
    this.matrix = matrix;
    this.save();
  }

  getAll() {
    return this.matrix.map((row) => ({
      id: row[0],
      name: row[1],
      phone: row[2],
      email: row[3],
      category: row[4],
      age: row[5],
      favorite: row[6]
    }));
  }

  async add(contact) {
    const row = [
      crypto.randomUUID(),
      contact.name,
      contact.phone,
      contact.email,
      contact.category,
      contact.age,
      contact.favorite
    ];
    await this.persist([...this.matrix, row]);
  }

  async update(id, contact) {
    const index = this.matrix.findIndex((row) => row[0] === id);
    if (index < 0) throw new Error("No se encontró el contacto que deseas editar.");
    const matrix = this.matrix.map((row, rowIndex) => rowIndex === index
      ? [id, contact.name, contact.phone, contact.email, contact.category, contact.age, contact.favorite]
      : row);
    await this.persist(matrix);
  }

  async remove(id) {
    const index = this.matrix.findIndex((row) => row[0] === id);
    if (index < 0) throw new Error("No se encontró el contacto que deseas eliminar.");
    await this.persist(this.matrix.filter((row) => row[0] !== id));
  }
}

class PhoneAgenda {
  constructor(repository) {
    this.repository = repository;
    this.activeCategory = "Todos";
    this.searchTerm = "";
    this.elements = {
      summary: document.querySelector("#summary"),
      filters: document.querySelector("#category-filters"),
      list: document.querySelector("#contacts-list"),
      count: document.querySelector("#contacts-count"),
      form: document.querySelector("#contact-form"),
      formTitle: document.querySelector("#form-title"),
      formMessage: document.querySelector("#form-message"),
      submitButton: document.querySelector("#submit-button"),
      cancelEdit: document.querySelector("#cancel-edit"),
      quickMessage: document.querySelector("#quick-message")
    };

    this.populateCategoryOptions();
    this.populateQuickMessages();
    this.updateFormRequirements();
    this.bindEvents();
    this.render();
  }

  populateCategoryOptions() {
    const select = document.querySelector("#category");
    select.replaceChildren(...CATEGORIES.map((category) => {
      const option = document.createElement("option");
      option.value = category;
      option.textContent = category;
      return option;
    }));
  }

  populateQuickMessages() {
    this.elements.quickMessage.replaceChildren(...QUICK_MESSAGES.map((message) => {
      const option = document.createElement("option");
      option.value = message.text;
      option.textContent = message.label;
      return option;
    }));
  }

  bindEvents() {
    this.elements.form.addEventListener("submit", (event) => this.handleSubmit(event));
    document.querySelector("#category").addEventListener("change", () => this.updateFormRequirements());
    this.elements.cancelEdit.addEventListener("click", () => this.resetForm());
    document.querySelector("#search-input").addEventListener("input", (event) => {
      this.searchTerm = event.target.value.trim().toLocaleLowerCase("es");
      this.renderContacts();
    });
    document.querySelector("#show-all").addEventListener("click", () => {
      this.activeCategory = "Todos";
      this.render();
    });
    this.elements.filters.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-category]");
      if (!button) return;
      this.activeCategory = button.dataset.category;
      this.render();
    });
    this.elements.list.addEventListener("click", (event) => this.handleContactAction(event));
  }

  updateFormRequirements() {
    const isEmergency = document.querySelector("#category").value === "EMERGENCIA";
    document.querySelector("#email").required = !isEmergency;
    document.querySelector("#age").required = !isEmergency;
  }

  async handleSubmit(event) {
    event.preventDefault();
    const formData = new FormData(this.elements.form);
    const contact = {
      name: formData.get("name").trim(),
      phone: formData.get("phone").trim(),
      email: formData.get("email").trim(),
      category: formData.get("category"),
      age: Number(formData.get("age")),
      favorite: formData.has("favorite")
    };
    const id = document.querySelector("#contact-id").value;

    try {
      if (id) await this.repository.update(id, contact);
      else await this.repository.add(contact);
      this.resetForm();
      this.render();
      this.showMessage(id ? "Contacto actualizado." : "Contacto guardado.", "success");
    } catch (error) {
      this.showMessage(error.message, "error");
    }
  }

  async handleContactAction(event) {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const contact = this.repository.getAll().find((item) => item.id === button.dataset.id);
    if (!contact) return;

    if (button.dataset.action === "edit") {
      document.querySelector("#contact-id").value = contact.id;
      document.querySelector("#name").value = contact.name;
      document.querySelector("#phone").value = contact.phone;
      document.querySelector("#email").value = contact.email;
      document.querySelector("#category").value = contact.category;
      document.querySelector("#age").value = contact.age;
      document.querySelector("#favorite").checked = contact.favorite;
      this.updateFormRequirements();
      this.elements.formTitle.textContent = "Editar contacto";
      this.elements.submitButton.textContent = "Guardar cambios";
      this.elements.cancelEdit.classList.remove("hidden");
      document.querySelector("#name").focus();
    } else if (button.dataset.action === "message") {
      const phone = contact.phone.replace(/\D/g, "");
      if (!phone) {
        this.showMessage("El contacto no tiene un número de teléfono válido.", "error");
        return;
      }
      const message = this.elements.quickMessage.value;
      const url = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
      window.open(url, "_blank", "noopener,noreferrer");
    } else if (button.dataset.action === "delete" && window.confirm(`¿Eliminar a ${contact.name} de tus contactos?`)) {
      try {
        await this.repository.remove(contact.id);
        this.render();
        this.showMessage("Contacto eliminado.", "success");
      } catch (error) {
        this.showMessage(error.message, "error");
      }
    }
  }

  resetForm() {
    this.elements.form.reset();
    document.querySelector("#contact-id").value = "";
    this.updateFormRequirements();
    this.elements.formTitle.textContent = "Agregar contacto";
    this.elements.submitButton.textContent = "Guardar contacto";
    this.elements.cancelEdit.classList.add("hidden");
    this.elements.formMessage.classList.add("hidden");
  }

  showMessage(message, type) {
    const element = this.elements.formMessage;
    element.textContent = message;
    element.className = `rounded-xl px-3 py-2 text-sm ${type === "error" ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`;
  }

  render() {
    this.renderSummary();
    this.renderFilters();
    this.renderContacts();
  }

  renderSummary() {
    const contacts = this.repository.getAll();
    const favoriteCount = contacts.filter((contact) => contact.favorite).length;
    const cards = [
      { label: "Contactos guardados", value: contacts.length, icon: "▣", color: "bg-violet-50 text-brand" },
      { label: "Favorito: sí", value: favoriteCount, icon: "★", color: "bg-amber-50 text-amber-600" },
      { label: "Favorito: no", value: contacts.length - favoriteCount, icon: "◎", color: "bg-sky-50 text-sky-600" }
    ];
    const cardElements = cards.map((card) => {
      const article = document.createElement("article");
      article.className = "flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft";
      article.innerHTML = `<div><p class="text-sm text-slate-500">${card.label}</p><p class="mt-2 text-3xl font-bold">${card.value}</p></div>`;
      const icon = document.createElement("span");
      icon.className = `grid h-12 w-12 place-items-center rounded-2xl text-xl ${card.color}`;
      icon.textContent = card.icon;
      article.append(icon);
      return article;
    });

    const report = document.createElement("div");
    report.className = "overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-soft sm:col-span-2 lg:col-span-3";
    const reportTitle = document.createElement("h2");
    reportTitle.className = "px-5 pt-5 text-base font-bold";
    reportTitle.textContent = "Contactos por categoría y condición de favorito";
    const tableWrap = document.createElement("div");
    tableWrap.className = "mt-3 overflow-x-auto";
    const table = document.createElement("table");
    table.className = "w-full min-w-[520px] text-left text-sm";
    const thead = document.createElement("thead");
    thead.className = "bg-slate-50 text-xs uppercase tracking-wide text-slate-500";
    const headerRow = document.createElement("tr");
    ["Categoría", "Favorito: sí", "Favorito: no", "Total"].forEach((label) => {
      const th = document.createElement("th");
      th.scope = "col";
      th.className = "px-5 py-3 font-semibold";
      th.textContent = label;
      headerRow.append(th);
    });
    thead.append(headerRow);
    const tbody = document.createElement("tbody");
    tbody.className = "divide-y divide-slate-100";
    CATEGORIES.forEach((category) => {
      const categoryContacts = contacts.filter((contact) => contact.category === category);
      const yes = categoryContacts.filter((contact) => contact.favorite).length;
      const no = categoryContacts.length - yes;
      const row = document.createElement("tr");
      [category, String(yes), String(no), String(categoryContacts.length)].forEach((value, index) => {
        const cell = document.createElement(index === 0 ? "th" : "td");
        if (index === 0) cell.scope = "row";
        cell.className = `px-5 py-3 ${index === 0 ? "font-semibold text-slate-700" : "text-slate-600"}`;
        cell.textContent = value;
        row.append(cell);
      });
      tbody.append(row);
    });
    const totalRow = document.createElement("tr");
    totalRow.className = "bg-slate-50 font-bold";
    [ "Total", String(favoriteCount), String(contacts.length - favoriteCount), String(contacts.length) ].forEach((value, index) => {
      const cell = document.createElement(index === 0 ? "th" : "td");
      if (index === 0) cell.scope = "row";
      cell.className = "px-5 py-3";
      cell.textContent = value;
      totalRow.append(cell);
    });
    tbody.append(totalRow);
    table.append(thead, tbody);
    tableWrap.append(table);
    report.append(reportTitle, tableWrap);
    this.elements.summary.className = "mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3";
    this.elements.summary.replaceChildren(...cardElements, report);
  }

  renderFilters() {
    const options = ["Todos", ...CATEGORIES];
    this.elements.filters.replaceChildren(...options.map((category) => {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.category = category;
      button.textContent = category;
      button.className = `rounded-full px-4 py-2 text-sm font-semibold transition ${
        this.activeCategory === category ? "bg-brand text-white" : "bg-slate-100 text-slate-600 hover:bg-violet-50 hover:text-brand"
      }`;
      return button;
    }));
  }

  renderContacts() {
    const contacts = this.repository.getAll().filter((contact) => {
      const matchesCategory = this.activeCategory === "Todos" || contact.category === this.activeCategory;
      const searchable = `${contact.name} ${contact.phone} ${contact.email}`.toLocaleLowerCase("es");
      return matchesCategory && searchable.includes(this.searchTerm);
    });
    this.elements.count.textContent = `${contacts.length} ${contacts.length === 1 ? "contacto" : "contactos"}`;

    if (contacts.length === 0) {
      const empty = document.createElement("div");
      empty.className = "rounded-2xl border border-dashed border-slate-300 px-5 py-12 text-center";
      empty.innerHTML = '<p class="text-3xl">⌕</p><p class="mt-3 font-semibold text-slate-700">No hay contactos para mostrar</p><p class="mt-1 text-sm text-slate-500">Agrega un contacto o cambia los filtros.</p>';
      this.elements.list.replaceChildren(empty);
      return;
    }

    const categories = this.activeCategory === "Todos" ? CATEGORIES : [this.activeCategory];
    const groups = categories.map((category) => {
      const groupContacts = contacts.filter((contact) => contact.category === category);
      if (groupContacts.length === 0) return null;
      const section = document.createElement("section");
      const heading = document.createElement("div");
      heading.className = "mb-3 flex items-center justify-between";
      const title = document.createElement("h3");
      title.className = "font-bold";
      title.textContent = category;
      const count = document.createElement("span");
      count.className = "rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-500";
      count.textContent = String(groupContacts.length);
      heading.append(title, count);
      const list = document.createElement("div");
      list.className = "divide-y divide-slate-100";
      groupContacts.forEach((contact) => list.append(this.createContactRow(contact)));
      section.append(heading, list);
      return section;
    }).filter(Boolean);
    this.elements.list.replaceChildren(...groups);
  }

  createContactRow(contact) {
    const row = document.createElement("article");
    row.className = "flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between";
    const info = document.createElement("div");
    info.className = "flex min-w-0 items-center gap-3";
    const avatar = document.createElement("span");
    avatar.className = "grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-50 font-bold text-brand";
    avatar.textContent = contact.name.trim().charAt(0).toLocaleUpperCase("es");
    const details = document.createElement("div");
    details.className = "min-w-0";
    const name = document.createElement("p");
    name.className = "truncate font-semibold";
    name.textContent = `${contact.name}${contact.favorite ? "  ★" : ""}`;
    const phone = document.createElement("p");
    phone.className = "mt-0.5 text-sm text-slate-500";
    phone.textContent = contact.phone;
    const email = document.createElement("p");
    email.className = "truncate text-xs text-slate-400";
    email.textContent = contact.category === "EMERGENCIA"
      ? "Servicio de emergencia · Quito"
      : `${contact.email} · ${contact.age} años`;
    details.append(name, phone, email);
    info.append(avatar, details);

    const actions = document.createElement("div");
    actions.className = "flex gap-2 pl-14 sm:pl-0";
    actions.append(
      contact.category === "EMERGENCIA"
        ? this.createCallButton(contact.phone)
        : this.createActionButton("message", contact.id, "Mensaje", "border-emerald-200 text-emerald-700 hover:bg-emerald-50"),
      this.createActionButton("edit", contact.id, "Editar", "border-slate-200 text-slate-600 hover:border-brand hover:text-brand"),
      this.createActionButton("delete", contact.id, "Eliminar", "border-rose-100 text-rose-600 hover:bg-rose-50")
    );
    row.append(info, actions);
    return row;
  }

  createCallButton(phone) {
    const link = document.createElement("a");
    link.href = `tel:${phone.replace(/\D/g, "")}`;
    link.textContent = "Llamar";
    link.className = "rounded-lg border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50";
    return link;
  }

  createActionButton(action, id, label, style) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.action = action;
    button.dataset.id = id;
    button.textContent = label;
    button.className = `rounded-lg border px-3 py-2 text-xs font-semibold transition ${style}`;
    return button;
  }
}

async function startAgenda() {
  const status = document.querySelector("#app-status");
  try {
    const repository = new ContactRepository();
    await repository.initialize();
    new PhoneAgenda(repository);
    status.textContent = "Agenda sincronizada y guardado automático activado.";
    status.classList.remove("hidden");
  } catch (error) {
    status.textContent = `${error.message} Inicia la agenda con «python main.py» y vuelve a cargar la página.`;
    status.className = "mb-6 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700";
  }
}

startAgenda();
