(function () {
  const STORAGE_KEY = "aidi2026-mastered-v1";

  const state = {
    data: null,
    category: "全部",
    difficulty: "全部",
    query: "",
    unmasteredOnly: false,
    showAllTranslations: false,
    mastered: new Set(loadMastered())
  };

  const dom = {
    categoryButtons: document.getElementById("categoryButtons"),
    cards: document.getElementById("cards"),
    emptyState: document.getElementById("emptyState"),
    searchInput: document.getElementById("searchInput"),
    difficultySelect: document.getElementById("difficultySelect"),
    unmasteredOnly: document.getElementById("unmasteredOnly"),
    resetButton: document.getElementById("resetButton"),
    totalCount: document.getElementById("totalCount"),
    visibleCount: document.getElementById("visibleCount"),
    masteredCount: document.getElementById("masteredCount"),
    currentCategory: document.getElementById("currentCategory"),
    resultHint: document.getElementById("resultHint"),
    toggleAllTranslations: document.getElementById("toggleAllTranslations"),
    template: document.getElementById("cardTemplate")
  };

  init();

  async function init() {
    wireEvents();
    try {
      state.data = await loadData();
      renderCategories();
      render();
    } catch (error) {
      dom.resultHint.textContent = "数据加载失败，请检查 data.json 或 data.js。";
      dom.cards.innerHTML = "";
      dom.emptyState.hidden = false;
      dom.emptyState.querySelector("strong").textContent = "数据加载失败";
      dom.emptyState.querySelector("p").textContent = error.message;
    }
  }

  async function loadData() {
    if (window.location.protocol === "file:" && window.AIDI_DATA) {
      return JSON.parse(JSON.stringify(window.AIDI_DATA));
    }

    try {
      const response = await fetch("data.json", { cache: "no-store" });
      if (!response.ok) {
        throw new Error("data.json HTTP 状态异常");
      }
      return await response.json();
    } catch (error) {
      if (window.AIDI_DATA) {
        return JSON.parse(JSON.stringify(window.AIDI_DATA));
      }
      throw new Error("无法读取 data.json，且未找到本地回退数据。");
    }
  }

  function wireEvents() {
    dom.searchInput.addEventListener("input", (event) => {
      state.query = event.target.value.trim();
      render();
    });

    dom.difficultySelect.addEventListener("change", (event) => {
      state.difficulty = event.target.value;
      render();
    });

    dom.unmasteredOnly.addEventListener("change", (event) => {
      state.unmasteredOnly = event.target.checked;
      render();
    });

    dom.resetButton.addEventListener("click", () => {
      state.category = "全部";
      state.difficulty = "全部";
      state.query = "";
      state.unmasteredOnly = false;
      state.showAllTranslations = false;
      dom.searchInput.value = "";
      dom.difficultySelect.value = "全部";
      dom.unmasteredOnly.checked = false;
      dom.toggleAllTranslations.textContent = "显示全部中文";
      renderCategories();
      render();
    });

    dom.toggleAllTranslations.addEventListener("click", () => {
      state.showAllTranslations = !state.showAllTranslations;
      dom.toggleAllTranslations.textContent = state.showAllTranslations ? "隐藏全部中文" : "显示全部中文";
      render();
    });
  }

  function renderCategories() {
    const categories = ["全部", ...state.data.categories];
    dom.categoryButtons.innerHTML = "";

    categories.forEach((category) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "category-button";
      button.textContent = category;
      button.classList.toggle("active", state.category === category);
      button.addEventListener("click", () => {
        state.category = category;
        renderCategories();
        render();
      });
      dom.categoryButtons.appendChild(button);
    });
  }

  function render() {
    const items = getFilteredItems();
    const total = state.data.items.length;

    dom.totalCount.textContent = total;
    dom.visibleCount.textContent = items.length;
    dom.masteredCount.textContent = state.mastered.size;
    dom.currentCategory.textContent = state.category === "全部" ? "全部场景" : state.category;
    dom.resultHint.textContent = buildResultHint(items.length, total);

    dom.cards.innerHTML = "";
    items.forEach((item) => dom.cards.appendChild(renderCard(item)));
    dom.emptyState.hidden = items.length > 0;
  }

  function getFilteredItems() {
    const query = normalize(state.query);

    return state.data.items.filter((item) => {
      if (state.category !== "全部" && item.category !== state.category) {
        return false;
      }
      if (state.difficulty !== "全部" && item.difficulty !== state.difficulty) {
        return false;
      }
      if (state.unmasteredOnly && state.mastered.has(item.id)) {
        return false;
      }
      if (!query) {
        return true;
      }

      const searchable = [
        item.title,
        item.category,
        item.scene,
        item.english,
        item.chinese,
        item.difficulty,
        item.source,
        ...(item.keywords || [])
      ].join(" ");

      return normalize(searchable).includes(query);
    });
  }

  function renderCard(item) {
    const fragment = dom.template.content.cloneNode(true);
    const card = fragment.querySelector(".phrase-card");
    const title = fragment.querySelector("h2");
    const category = fragment.querySelector(".card-category");
    const scene = fragment.querySelector(".scene");
    const english = fragment.querySelector(".english");
    const translation = fragment.querySelector(".translation");
    const translationToggle = fragment.querySelector(".translation-toggle");
    const keywordRow = fragment.querySelector(".keyword-row");
    const source = fragment.querySelector(".source");
    const masterButton = fragment.querySelector(".master-button");

    const isMastered = state.mastered.has(item.id);
    card.classList.toggle("mastered", isMastered);
    title.textContent = item.title;
    category.textContent = `${item.category} · ${item.difficulty}`;
    scene.textContent = item.scene;
    english.textContent = item.english;
    translation.textContent = item.chinese;
    translation.hidden = !state.showAllTranslations;
    translationToggle.textContent = state.showAllTranslations ? "隐藏中文" : "显示中文";
    source.textContent = `来源：${item.source}`;
    masterButton.textContent = isMastered ? "已掌握" : "标记已掌握";
    masterButton.classList.toggle("active", isMastered);

    (item.keywords || []).forEach((keyword) => {
      const tag = document.createElement("span");
      tag.className = "keyword";
      tag.textContent = keyword;
      keywordRow.appendChild(tag);
    });

    const toggleTranslation = () => {
      translation.hidden = !translation.hidden;
      translationToggle.textContent = translation.hidden ? "显示中文" : "隐藏中文";
      translationToggle.setAttribute("aria-expanded", String(!translation.hidden));
    };

    translationToggle.setAttribute("aria-expanded", String(!translation.hidden));
    translationToggle.addEventListener("click", toggleTranslation);

    card.addEventListener("click", (event) => {
      if (event.target.closest("button")) {
        return;
      }
      toggleTranslation();
    });

    masterButton.addEventListener("click", () => {
      toggleMastered(item.id);
      render();
    });

    return fragment;
  }

  function buildResultHint(visible, total) {
    const parts = [`显示 ${visible}/${total} 条`];
    if (state.query) {
      parts.push(`关键词：“${state.query}”`);
    }
    if (state.difficulty !== "全部") {
      parts.push(`难度：${state.difficulty}`);
    }
    if (state.unmasteredOnly) {
      parts.push("仅未掌握");
    }
    return parts.join(" · ");
  }

  function toggleMastered(id) {
    if (state.mastered.has(id)) {
      state.mastered.delete(id);
    } else {
      state.mastered.add(id);
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...state.mastered]));
  }

  function loadMastered() {
    try {
      const value = localStorage.getItem(STORAGE_KEY);
      return value ? JSON.parse(value) : [];
    } catch (error) {
      return [];
    }
  }

  function normalize(value) {
    return String(value || "").toLowerCase();
  }
})();
