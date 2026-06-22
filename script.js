const STORAGE_KEY = "saseelan-imported-images";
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

  input?.addEventListener("change", () => importImage(input));
}

document.querySelectorAll(".image-frame[data-image-slot]").forEach(setupImageFrame);
