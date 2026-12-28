const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ACCEPTED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const CATEGORIES = ["unsorted", "nature", "people", "places"];

const fileInput = document.querySelector("#file-input");
const dropZone = document.querySelector("#drop-zone");
const gallerySection = document.querySelector("#gallery-section");
const photoGrid = document.querySelector("#photo-grid");
const photoCount = document.querySelector("#photo-count");
const uploadMessage = document.querySelector("#upload-message");
const noResults = document.querySelector("#no-results");
const lightbox = document.querySelector("#lightbox");
const lightboxImage = document.querySelector("#lightbox-image");
const lightboxCaption = document.querySelector("#lightbox-caption");
const filterButtons = [...document.querySelectorAll(".filter-chip")];

const photos = [];
let activeFilter = "all";
let activePhotoIndex = -1;

function openFilePicker() {
  fileInput.click();
}

document.querySelector("#add-photos").addEventListener("click", openFilePicker);
document.querySelector("#browse-button").addEventListener("click", openFilePicker);
document.querySelector("#gallery-add").addEventListener("click", openFilePicker);

fileInput.addEventListener("change", (event) => {
  addFiles(event.target.files);
  fileInput.value = "";
});

for (const eventName of ["dragenter", "dragover"]) {
  dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropZone.classList.add("is-dragging");
  });
}

for (const eventName of ["dragleave", "drop"]) {
  dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    if (eventName === "drop") addFiles(event.dataTransfer.files);
    dropZone.classList.remove("is-dragging");
  });
}

document.addEventListener("dragover", (event) => event.preventDefault());
document.addEventListener("drop", (event) => {
  if (!dropZone.contains(event.target)) event.preventDefault();
});

function addFiles(fileList) {
  const files = [...fileList];
  if (!files.length) return;

  const errors = [];
  let added = 0;
  for (const file of files) {
    if (!ACCEPTED_TYPES.has(file.type)) {
      errors.push(`${file.name}: choose a JPEG, PNG, or WEBP image.`);
      continue;
    }
    if (file.size > MAX_FILE_SIZE) {
      errors.push(`${file.name}: the file is larger than 10 MB.`);
      continue;
    }
    photos.push({
      file,
      url: URL.createObjectURL(file),
      category: "unsorted",
    });
    added += 1;
  }

  uploadMessage.textContent = errors.length
    ? errors.join(" ")
    : added
      ? `${added} ${added === 1 ? "photo" : "photos"} added to your collection.`
      : "";

  if (added) {
    gallerySection.hidden = false;
    renderGallery();
  }
}

function renderGallery() {
  photoGrid.replaceChildren();
  photoCount.textContent = photos.length;
  const filteredPhotos = photos.filter(
    (photo) => activeFilter === "all" || photo.category === activeFilter,
  );
  noResults.hidden = filteredPhotos.length > 0;

  for (const photo of filteredPhotos) {
    const index = photos.indexOf(photo);
    const card = document.createElement("article");
    card.className = "photo-card";
    card.dataset.category = photo.category;

    const preview = document.createElement("div");
    preview.className = "photo-preview";
    preview.tabIndex = 0;
    preview.setAttribute("role", "button");
    preview.setAttribute("aria-label", `View ${photo.file.name}`);
    const image = document.createElement("img");
    image.src = photo.url;
    image.alt = photo.file.name;
    preview.append(image);
    preview.addEventListener("click", () => openLightbox(index));
    preview.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openLightbox(index);
      }
    });

    const categorySelect = document.createElement("select");
    categorySelect.className = "photo-category";
    categorySelect.setAttribute("aria-label", `Category for ${photo.file.name}`);
    for (const category of CATEGORIES) {
      const option = document.createElement("option");
      option.value = category;
      option.textContent = category[0].toUpperCase() + category.slice(1);
      option.selected = photo.category === category;
      categorySelect.append(option);
    }
    categorySelect.addEventListener("change", () => {
      photo.category = categorySelect.value;
      renderGallery();
    });

    card.append(preview, categorySelect);
    photoGrid.append(card);
  }
}

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    filterButtons.forEach((filter) => {
      const isActive = filter === button;
      filter.classList.toggle("is-active", isActive);
      filter.setAttribute("aria-pressed", String(isActive));
    });
    renderGallery();
  });
});

function openLightbox(index) {
  activePhotoIndex = index;
  updateLightbox();
  lightbox.showModal();
}

function updateLightbox() {
  const photo = photos[activePhotoIndex];
  if (!photo) return;
  lightboxImage.src = photo.url;
  lightboxImage.alt = photo.file.name;
  lightboxCaption.textContent = photo.file.name;
}

function moveLightbox(direction) {
  if (!photos.length) return;
  activePhotoIndex = (activePhotoIndex + direction + photos.length) % photos.length;
  updateLightbox();
}

document.querySelector("#lightbox-prev").addEventListener("click", () => moveLightbox(-1));
document.querySelector("#lightbox-next").addEventListener("click", () => moveLightbox(1));
document.querySelector("#lightbox-close").addEventListener("click", () => lightbox.close());
lightbox.addEventListener("click", (event) => {
  if (event.target === lightbox) lightbox.close();
});
document.addEventListener("keydown", (event) => {
  if (!lightbox.open) return;
  if (event.key === "ArrowRight") moveLightbox(1);
  if (event.key === "ArrowLeft") moveLightbox(-1);
});
