const STORAGE_KEY = "saseelan-imported-images";
const CUSTOM_ITEMS_KEY = "saseelan-custom-items";
const imageExtensions = [
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".gif",
  ".JPG",
  ".JPEG",
  ".PNG",
  ".WEBP",
  ".GIF",
];
const imageFolders = ["", "images/"];

function imageCandidates(baseName) {
  return imageFolders.flatMap((folder) =>
    imageExtensions.map((extension) => `${folder}${baseName}${extension}`)
  );
}

function encodeImagePath(path) {
  return path
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
}

function getStoredImages() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

function saveImportedImage(imageId, dataUrl) {
  try {
    const storedImages = getStoredImages();
    storedImages[imageId] = dataUrl;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(storedImages));
    return true;
  } catch {
    return false;
  }
}

function removeImportedImage(imageId) {
  const storedImages = getStoredImages();
  delete storedImages[imageId];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(storedImages));
}

function getCustomItems() {
  try {
    return JSON.parse(localStorage.getItem(CUSTOM_ITEMS_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveCustomItems(items) {
  localStorage.setItem(CUSTOM_ITEMS_KEY, JSON.stringify(items));
}

function showImage(frame, img, source) {
  img.src = source;
  frame.classList.add("loaded");
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function compressImage(file, maxWidth = 1200, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      const image = new Image();

      image.onload = () => {
        const scale = Math.min(1, maxWidth / image.width);
        const width = Math.max(1, Math.round(image.width * scale));
        const height = Math.max(1, Math.round(image.height * scale));
        const canvas = document.createElement("canvas");

        canvas.width = width;
        canvas.height = height;

        const context = canvas.getContext("2d");
        context.drawImage(image, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };

      image.onerror = reject;
      image.src = reader.result;
    };

    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function prepareImageData(file) {
  try {
    return await compressImage(file);
  } catch {
    return readFileAsDataUrl(file);
  }
}

function tryImageSource(img, sources, index = 0) {
  const frame = img.closest(".image-frame");

  if (index >= sources.length) {
    img.removeAttribute("src");
    frame?.classList.remove("loaded");
    return;
  }

  const testImage = new Image();
  const source = encodeImagePath(sources[index]);

  testImage.onload = () => showImage(frame, img, source);
  testImage.onerror = () => tryImageSource(img, sources, index + 1);
  testImage.src = source;
}

function loadImage(img) {
  const frame = img.closest(".image-frame");
  const imageId = img.dataset.imageId;
  const storedImages = getStoredImages();

  if (imageId && storedImages[imageId]) {
    showImage(frame, img, storedImages[imageId]);
    return;
  }

  const baseName = img.dataset.imageBase;
  if (baseName) {
    tryImageSource(img, imageCandidates(baseName));
  }
}

function openImagePicker(frame) {
  const input = frame.querySelector(".image-import-input");
  input?.click();
}

async function importImage(fileInput) {
  const file = fileInput.files?.[0];
  if (!file) {
    return;
  }

  const frame = fileInput.closest(".image-frame");
  const img = frame?.querySelector("img[data-image-id]");
  const imageId = img?.dataset.imageId;

  if (!frame || !img || !imageId) {
    return;
  }

  try {
    const dataUrl = await prepareImageData(file);
    saveImportedImage(imageId, dataUrl);
    showImage(frame, img, dataUrl);
  } catch {
    window.alert("Could not import this image. Please try another image file.");
  } finally {
    fileInput.value = "";
  }
}

function setupImageFrame(frame) {
  const input = frame.querySelector(".image-import-input");
  const importButton = frame.querySelector(".import-button");
  const img = frame.querySelector("img[data-image-id]");

  if (img) {
    loadImage(img);
  }

  importButton?.addEventListener("click", (event) => {
    event.stopPropagation();
    openImagePicker(frame);
  });

  frame.addEventListener("click", () => {
    if (frame.classList.contains("loaded")) {
      openImagePicker(frame);
    }
  });

  input?.addEventListener("change", () => importImage(input));
}

function createCustomItemCard(item) {
  const article = document.createElement("article");
  article.className = "custom-item-card";
  article.dataset.itemId = item.id;

  article.innerHTML = `
    <button type="button" class="delete-item-button" aria-label="Delete item">×</button>
    <div class="image-frame" data-image-slot="${item.id}">
      <img data-image-id="${item.id}" alt="${item.title}">
      <div class="image-placeholder">
        <span>${item.title}</span>
        <span class="import-hint">Choose an image from your computer</span>
        <button type="button" class="import-button">Choose Image</button>
      </div>
      <input class="image-import-input" type="file" accept="image/*">
    </div>
    <div class="card-content">
      <p class="card-label">${item.label || "My Item"}</p>
      <h3>${item.title}</h3>
      <p>${item.description}</p>
    </div>
  `;

  article.querySelector(".delete-item-button").addEventListener("click", () => {
    deleteCustomItem(item.id);
  });

  setupImageFrame(article.querySelector(".image-frame"));
  return article;
}

function renderCustomItems() {
  const grid = document.getElementById("custom-items-grid");
  const items = getCustomItems();

  grid.innerHTML = "";

  if (!items.length) {
    grid.innerHTML =
      '<p class="empty-custom-items">Click the + button to add anything you want.</p>';
    return;
  }

  items.forEach((item) => {
    grid.appendChild(createCustomItemCard(item));
  });
}

function deleteCustomItem(itemId) {
  const items = getCustomItems().filter((item) => item.id !== itemId);
  saveCustomItems(items);
  removeImportedImage(itemId);
  renderCustomItems();
}

async function addCustomItem(formData) {
  const title = formData.get("title")?.toString().trim();
  const description = formData.get("description")?.toString().trim();
  const label = formData.get("label")?.toString().trim() || "My Item";
  const imageFile = formData.get("image");

  if (!title || !description) {
    return;
  }

  const item = {
    id: `custom-${Date.now()}`,
    label,
    title,
    description,
  };

  const items = getCustomItems();
  items.push(item);
  saveCustomItems(items);

  if (imageFile instanceof File && imageFile.size > 0) {
    const dataUrl = await prepareImageData(imageFile);
    saveImportedImage(item.id, dataUrl);
  }

  renderCustomItems();
}

function openAddModal() {
  const modal = document.getElementById("add-modal");
  modal.hidden = false;
}

function closeAddModal() {
  const modal = document.getElementById("add-modal");
  const form = document.getElementById("add-item-form");
  modal.hidden = true;
  form.reset();
}

document.querySelectorAll(".image-frame[data-image-slot]").forEach(setupImageFrame);

document.getElementById("open-add-modal")?.addEventListener("click", openAddModal);

document.querySelectorAll("[data-close-modal]").forEach((element) => {
  element.addEventListener("click", closeAddModal);
});

document.getElementById("add-item-form")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  await addCustomItem(new FormData(form));
  closeAddModal();
});

renderCustomItems();
