"use strict";

const MODEL_ID = "Xenova/clip-vit-base-patch32";

const LIBRARY_URL =
  "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2";

const fileInput = document.getElementById("outfitFile");
const dropzone = document.getElementById("studioDropzone");
const uploadPrompt = document.getElementById("uploadPrompt");
const previewImage = document.getElementById("previewImage");
const fileName = document.getElementById("fileName");
const removeButton = document.getElementById("removeImage");
const analyseButton = document.getElementById("analyseButton");
const statusMessage = document.getElementById("studioStatus");

const analysisResults = document.getElementById("analysisResults");
const productsSection = document.getElementById("studioProducts");
const productGrid = document.getElementById("studioProductGrid");

let classifierPromise = null;
let currentImageUrl = null;
let isAnalysing = false;

const styleOptions = [
  {
    key: "casual",
    label: "Casual everyday",
    prompt:
      "a casual outfit with a simple sweater or t-shirt, jeans and comfortable everyday footwear",
  },
  {
    key: "streetwear",
    label: "Streetwear",
    prompt:
      "an urban streetwear outfit with an oversized hoodie, cargo trousers, relaxed layers and sneakers",
  },
  {
    key: "smart",
    label: "Smart casual",
    prompt:
      "a smart casual outfit with a knit sweater or collared shirt, chinos or tailored trousers and clean footwear",
  },
  {
    key: "formal",
    label: "Formal suit",
    prompt:
      "a formal business suit with a structured blazer, dress shirt and matching suit trousers",
  },
  {
    key: "ethnic",
    label: "Ethnic / traditional",
    prompt:
      "a traditional Indian ethnic outfit featuring a kurti or kurta with palazzo or salwar bottoms",
  },
  {
    key: "sporty",
    label: "Sporty / activewear",
    prompt:
      "an athletic outfit with sportswear, joggers and performance running shoes",
  },
];

const seasonOptions = [
  {
    key: "spring",
    label: "Spring",
    prompt: "a light layered outfit suitable for spring",
  },
  {
    key: "summer",
    label: "Summer",
    prompt: "a breathable lightweight outfit suitable for summer",
  },
  {
    key: "autumn",
    label: "Autumn",
    prompt: "an outfit with layered earthy tones suitable for autumn",
  },
  {
    key: "winter",
    label: "Winter",
    prompt: "a warm layered outfit suitable for winter",
  },
];

const occasionOptions = [
  {
    key: "everyday",
    label: "Everyday casual",
    prompt: "an outfit suitable for everyday casual wear",
  },
  {
    key: "travel",
    label: "Travel",
    prompt: "a comfortable stylish travel outfit",
  },
  {
    key: "party",
    label: "Party / evening",
    prompt: "a stylish outfit suitable for a party or evening event",
  },
  {
    key: "wedding",
    label: "Wedding guest",
    prompt: "an elegant outfit suitable for attending a wedding",
  },
  {
    key: "work",
    label: "Work / smart event",
    prompt: "a neat outfit suitable for work or a smart event",
  },
];

const paletteOptions = [
  {
    key: "neutral",
    label: "Neutral and minimal",
    prompt: "an outfit with neutral beige cream and understated colours",
  },
  {
    key: "earthy",
    label: "Earthy tones",
    prompt: "an outfit with earthy brown olive and tan colours",
  },
  {
    key: "monochrome",
    label: "Monochrome",
    prompt: "a black white and grey monochrome outfit",
  },
  {
    key: "cool",
    label: "Cool tones",
    prompt: "an outfit with cool blue grey and muted colours",
  },
  {
    key: "bold",
    label: "Bold and vibrant",
    prompt: "an outfit with bold bright and vibrant colours",
  },
];

// --------------------------------------------------
// LOAD THE BROWSER AI MODEL
// --------------------------------------------------

async function getClassifier() {
  if (!classifierPromise) {
    classifierPromise = (async () => {
      const { pipeline } = await import(LIBRARY_URL);

      return pipeline("zero-shot-image-classification", MODEL_ID, {
        device: "wasm",
        dtype: "q8",
      });
    })();
  }

  return classifierPromise;
}

// --------------------------------------------------
// FILE VALIDATION AND PREVIEW
// --------------------------------------------------

function showStatus(message) {
  statusMessage.textContent = message;
}

function clearImage() {
  if (currentImageUrl) {
    URL.revokeObjectURL(currentImageUrl);
    currentImageUrl = null;
  }

  fileInput.value = "";
  previewImage.removeAttribute("src");
  previewImage.hidden = true;
  uploadPrompt.hidden = false;

  fileName.textContent = "No image selected";
  removeButton.hidden = true;
  analyseButton.disabled = true;

  analysisResults.hidden = true;
  productsSection.hidden = true;

  showStatus("Upload an outfit to begin.");
}

function selectImage(file) {
  if (!file) return;

  if (!file.type.startsWith("image/")) {
    showStatus("Please select an image file.");
    return;
  }

  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

  if (!allowedTypes.includes(file.type)) {
    showStatus("Please use JPG, PNG or WEBP format.");
    return;
  }

  const maxSize = 8 * 1024 * 1024;

  if (file.size > maxSize) {
    showStatus("The image is too large. Maximum size is 8 MB.");
    return;
  }

  if (currentImageUrl) {
    URL.revokeObjectURL(currentImageUrl);
  }

  currentImageUrl = URL.createObjectURL(file);

  previewImage.onload = () => {
    previewImage.hidden = false;
    uploadPrompt.hidden = true;

    fileName.textContent = file.name;
    removeButton.hidden = false;
    analyseButton.disabled = false;

    analysisResults.hidden = true;
    productsSection.hidden = true;

    showStatus("Image ready. Select Analyse my outfit.");
  };

  previewImage.onerror = () => {
    clearImage();
    showStatus("This image could not be opened.");
  };

  previewImage.src = currentImageUrl;
}

// --------------------------------------------------
// FILE INPUT EVENTS
// --------------------------------------------------

fileInput.addEventListener("change", () => {
  const file = fileInput.files?.[0];

  if (file) {
    selectImage(file);
  }
});

removeButton.addEventListener("click", clearImage);

dropzone.addEventListener("dragover", (event) => {
  event.preventDefault();
  dropzone.classList.add("is-dragging");
});

dropzone.addEventListener("dragleave", () => {
  dropzone.classList.remove("is-dragging");
});

dropzone.addEventListener("drop", (event) => {
  event.preventDefault();
  dropzone.classList.remove("is-dragging");

  const file = event.dataTransfer?.files?.[0];

  if (file) {
    selectImage(file);
  }
});

// --------------------------------------------------
// IMAGE CLASSIFICATION
// --------------------------------------------------

async function classifyOptions(classifier, options) {
  const predictions = await classifier(
    previewImage.src,
    options.map((option) => option.prompt),
  );

  return predictions
    .map((prediction) => {
      const matchingOption = options.find(
        (option) => option.prompt === prediction.label,
      );

      if (!matchingOption) return null;

      return {
        ...matchingOption,
        score: prediction.score,
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score);
}

// --------------------------------------------------
// DISPLAY RESULTS
// --------------------------------------------------

function renderResults(containerId, results) {
  const container = document.getElementById(containerId);

  container.replaceChildren();

  results.slice(0, 3).forEach((result) => {
    const percent = Math.max(0, Math.min(100, Math.round(result.score * 100)));

    const match = document.createElement("div");
    match.className = "studio-match";

    const label = document.createElement("span");
    label.textContent = result.label;

    const value = document.createElement("strong");
    value.textContent = `${percent}%`;

    match.append(label, value);

    const bar = document.createElement("div");
    bar.className = "studio-match-bar";

    const fill = document.createElement("span");
    fill.style.width = `${percent}%`;

    bar.appendChild(fill);

    container.append(match, bar);
  });
}
// --------------------------------------------------
// HUMAN-FRIENDLY STYLE EXPLANATIONS
// --------------------------------------------------

const styleInsights = {
  casual:
    "This look has a relaxed, everyday feel. Its overall styling makes it suitable for a comfortable daily wardrobe.",

  streetwear:
    "This outfit leans towards contemporary streetwear. It gives a relaxed urban look that works well with sneakers and casual layers.",

  smart:
    "This look has a polished but relaxed appearance. It could work well for occasions where you want to look put together without being overly formal.",

  formal:
    "The styling has a more dressed-up appearance. Consider pairing it with cleaner footwear and understated accessories.",

  sporty:
    "This outfit has an active, athletic direction. Comfortable footwear and functional layers would complement the look.",
};

const seasonInsights = {
  spring:
    "The model finds similarities with lighter, transitional spring outfits. Consider breathable layers that can be adjusted as temperatures change.",

  summer:
    "The look resembles lightweight summer styling. Breathable fabrics, relaxed fits and lighter layers would be worth considering.",

  autumn:
    "The outfit has similarities with autumn styling. Earthy colours, versatile layers and textured pieces can help complete this direction.",

  winter:
    "The visual styling resembles a winter outfit. Layering with warmer garments and suitable footwear could complete the look. Actual warmth depends on fabric and construction.",
};

const occasionInsights = {
  everyday:
    "This look could work for everyday activities, casual outings and relaxed plans.",

  travel:
    "This outfit has a travel-friendly style direction. Comfortable footwear and practical layers can make it more versatile.",

  party:
    "The visual style could suit a party or evening outing. A more distinctive shoe or accessory can make the outfit stand out.",

  wedding:
    "The outfit has some similarities with wedding-guest styling. Check the event's dress code before deciding whether it is appropriate.",

  work: "This look has similarities with smart workwear. Its suitability depends on your workplace's dress expectations.",
};

const paletteInsights = {
  neutral:
    "Neutral colours are versatile and easy to coordinate. Cream, beige, black and white can work together without making the outfit feel busy.",

  earthy:
    "Earthy colours create a grounded look. Brown, olive, tan and cream are useful combinations to explore.",

  monochrome:
    "A monochrome palette creates a clean, coordinated appearance. Different textures can add depth without introducing too many colours.",

  cool: "Cool colours offer a calm, understated direction. Blue, grey and muted tones can complement one another.",

  bold: "A bolder palette creates more visual impact. Balance brighter pieces with neutral footwear or accessories.",
};

function renderInsight(elementId, results, descriptions) {
  const element = document.getElementById(elementId);

  if (!element || !results || !results.length) {
    return;
  }

  const best = results[0];
  const second = results[1];

  const explanation =
    descriptions[best.key] ||
    "This is the closest visual match among the styling options tested.";

  let comparison = "";

  if (second && best.score - second.score < 0.08) {
    comparison = ` It also shares similarities with ${second.label.toLowerCase()}, so this look may fit both directions.`;
  } else {
    comparison = ` Among the options tested, ${best.label.toLowerCase()} is the strongest match.`;
  }

  element.textContent = explanation + comparison;
}

// --------------------------------------------------
// CATALOGUE RECOMMENDATIONS
// --------------------------------------------------

// --------------------------------------------------
// SMART NEXSTEP PRODUCT RECOMMENDATIONS
// --------------------------------------------------

// --------------------------------------------------
// OUTFIT-AWARE PRODUCT RECOMMENDATIONS
// --------------------------------------------------

// --------------------------------------------------
// PRECISE PRODUCT MATCHING
// Uses actual product names and types, not descriptions.
// --------------------------------------------------

function recommendProducts(styleKey, paletteKey, occasionKey) {
  const profiles = {
    casual: {
      clothing: [
        "hoodie",
        "t-shirt",
        "tee",
        "jeans",
        "jogger",
        "sweatshirt",
        "sweater",
        "chino",
        "casual shirt",
      ],
      shoes: ["lifestyle runner", "low-top sneakers"],
      accessories: ["cap", "backpack"],
    },

    streetwear: {
      clothing: [
        "hoodie",
        "streetwear",
        "oversized",
        "graphic",
        "utility jacket",
        "cargo",
        "jacket",
      ],
      shoes: ["high-top", "chunky sneaker", "streetwear sneaker"],
      accessories: ["cap", "utility pack", "backpack", "sunglasses"],
    },

    smart: {
      clothing: [
        "blazer",
        "dress shirt",
        "formal shirt",
        "formal trouser",
        "tailored trouser",
        "chino",
        "waistcoat",
      ],
      shoes: ["loafer", "oxford", "derby", "formal shoe"],
      accessories: ["dress watch", "formal watch"],
    },

    formal: {
      clothing: [
        "suit",
        "blazer",
        "dress shirt",
        "formal shirt",
        "formal trouser",
        "tailored trouser",
        "waistcoat",
      ],
      shoes: ["loafer", "oxford", "derby", "formal shoe"],
      accessories: ["dress watch", "formal watch", "tie", "cufflink"],
    },

    ethnic: {
      clothing: [
        "kurti",
        "kurta",
        "palazzo",
        "salwar",
        "ethnic",
        "traditional",
        "dupatta",
      ],
      shoes: ["juti", "mojari", "ethnic footwear"],
      accessories: ["jhumka", "bangle", "ethnic jewellery"],
    },

    sporty: {
      clothing: [
        "sportswear",
        "track pants",
        "training tee",
        "activewear",
        "joggers",
      ],
      shoes: ["performance", "runner", "running shoe", "trainer"],
      accessories: ["sports bag"],
    },
  };

  const paletteRules = {
    neutral: [
      "white",
      "cream",
      "beige",
      "black",
      "grey",
      "gray",
      "tan",
      "ivory",
    ],

    earthy: ["brown", "olive", "tan", "beige", "green", "cream"],

    monochrome: ["black", "white", "grey", "gray"],

    cool: ["blue", "navy", "grey", "gray", "silver"],

    bold: ["red", "orange", "yellow", "green", "blue", "pink"],
  };

  const profile = profiles[styleKey];

  const palette = paletteRules[paletteKey] || [];

  const cards = Array.from(
    productGrid.querySelectorAll("[data-studio-product]"),
  );

  // Hide every product before calculating matches.
  cards.forEach((card) => {
    card.hidden = true;
  });

  const matches = [];

  cards.forEach((card, index) => {
    const category = card.dataset.category || "";

    const name = (card.dataset.name || "").toLowerCase();
    const type = (card.dataset.type || "").toLowerCase();

    // Use only actual product identity information.
    const productText = `${name} ${type}`;

    if (!profile) return;

    const allowedKeywords = profile[category] || [];

    // Product must have an exact style-related keyword.
    const matchedKeywords = allowedKeywords.filter((keyword) =>
      productText.includes(keyword),
    );

    if (matchedKeywords.length === 0) {
      return;
    }

    // Read saved product colours.
    let productColours = [];

    try {
      const rawColours = JSON.parse(card.dataset.colours || "[]");

      productColours = rawColours.map((colour) => {
        if (typeof colour === "string") {
          return colour.toLowerCase();
        }

        return String(colour.name || "").toLowerCase();
      });
    } catch (error) {
      console.warn("Could not read product colours:", error);
    }

    // Colour only improves ranking. It cannot create a match.
    const colourMatches = palette.filter((colour) =>
      productColours.some((productColour) => productColour.includes(colour)),
    ).length;

    const score = matchedKeywords.length * 10 + colourMatches * 2;

    matches.push({
      card,
      score,
      index,
    });
  });

  // Sort by actual style relevance.
  matches.sort((a, b) => b.score - a.score || a.index - b.index);

  // Do not force products from missing categories.
  // Build a balanced outfit recommendation.
  const selected = [];
  const categoryCounts = {};

  // First reserve one slot for the best relevant shoe.
  const bestShoe = matches.find(
    (product) => product.card.dataset.category === "shoes",
  );

  if (bestShoe) {
    selected.push(bestShoe);
    categoryCounts.shoes = 1;
  }

  // Then add clothing and accessories.
  for (const product of matches) {
    if (selected.length >= 4) break;

    if (selected.includes(product)) continue;

    const category = product.card.dataset.category;
    const count = categoryCounts[category] || 0;

    if (count >= 2) continue;

    selected.push(product);
    categoryCounts[category] = count + 1;
  }

  selected.forEach((product) => {
    product.card.hidden = false;
    productGrid.appendChild(product.card);
  });

  // Show a genuine no-match message.
  let noMatches = document.getElementById("studioNoMatches");

  if (!noMatches) {
    noMatches = document.createElement("p");
    noMatches.id = "studioNoMatches";
    noMatches.className = "studio-no-match-message";
    productGrid.after(noMatches);
  }

  noMatches.hidden = selected.length > 0;

  if (styleKey === "ethnic") {
    noMatches.textContent =
      "We haven't added ethnic or kurti products to NEXSTEP yet. Check back as our collection grows.";
  } else if (styleKey === "formal" || styleKey === "smart") {
    noMatches.textContent =
      "We haven't added formalwear and formal footwear to our current collection yet.";
  } else {
    noMatches.textContent =
      "No close matches were found in our current collection. Explore all NEXSTEP products instead.";
  }

  productsSection.hidden = false;
}
// --------------------------------------------------
// ANALYSE OUTFIT
// --------------------------------------------------

analyseButton.addEventListener("click", async () => {
  if (!currentImageUrl || isAnalysing) return;

  isAnalysing = true;
  analyseButton.disabled = true;
  analyseButton.textContent = "Analysing your outfit...";

  analysisResults.hidden = true;
  productsSection.hidden = true;

  try {
    showStatus(
      "Loading the browser AI model. On first use this may take a little time.",
    );

    const classifier = await getClassifier();

    showStatus("Studying the colours and visual style...");

    const styleResults = await classifyOptions(classifier, styleOptions);

    const seasonResults = await classifyOptions(classifier, seasonOptions);

    const occasionResults = await classifyOptions(classifier, occasionOptions);

    const paletteResults = await classifyOptions(classifier, paletteOptions);

    renderResults("styleResults", styleResults);
    renderResults("seasonResults", seasonResults);
    renderResults("occasionResults", occasionResults);
    renderResults("paletteResults", paletteResults);
    // Add human-readable styling advice.
    renderInsight("styleInsight", styleResults, styleInsights);
    renderInsight("seasonInsight", seasonResults, seasonInsights);
    renderInsight("occasionInsight", occasionResults, occasionInsights);
    renderInsight("paletteInsight", paletteResults, paletteInsights);

    recommendProducts(
      styleResults[0]?.key,
      paletteResults[0]?.key,
      occasionResults[0]?.key,
    );

    analysisResults.hidden = false;

    showStatus("Your outfit analysis is ready.");

    analysisResults.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  } catch (error) {
    console.error("Style Studio error:", error);

    showStatus(
      "AI could not load. Check your internet connection and try again.",
    );
  } finally {
    isAnalysing = false;
    analyseButton.disabled = !currentImageUrl;
    analyseButton.innerHTML = "Analyse my outfit <span>↗</span>";
  }
});
