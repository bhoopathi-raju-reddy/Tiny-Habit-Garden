import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { PLANT_PHOTOS } from "../src/content/plantPhotos.ts";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));
const outputDirectory = path.join(projectRoot, "public", "plants", "photos");
const maximumPhotoBytes = 120 * 1024;
const maximumTotalBytes = 3 * 1024 * 1024;

async function encodeWebp(
  page: import("playwright").Page,
  source: Buffer,
  contentType: string,
): Promise<{ bytes: Buffer; width: number; height: number }> {
  const sourceBase64 = source.toString("base64");
  for (const maximumDimension of [1000, 850, 700, 600]) {
    for (const quality of [0.8, 0.7, 0.6, 0.5, 0.4]) {
      const encoded = await page.evaluate(
        async ({ base64, type, maxDimension, imageQuality }) => {
          const image = new Image();
          image.src = `data:${type};base64,${base64}`;
          await image.decode();

          const resize = Math.min(
            1,
            800 / image.naturalWidth,
            maxDimension / image.naturalHeight,
          );
          const width = Math.max(1, Math.round(image.naturalWidth * resize));
          const height = Math.max(1, Math.round(image.naturalHeight * resize));
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const context = canvas.getContext("2d");
          if (!context) throw new Error("Could not create an image canvas.");
          context.drawImage(image, 0, 0, width, height);
          const blob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob(resolve, "image/webp", imageQuality),
          );
          if (!blob) throw new Error("Could not encode the plant photo.");
          return {
            base64: await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => {
                if (typeof reader.result !== "string") {
                  reject(new Error("Could not read the encoded plant photo."));
                  return;
                }
                resolve(reader.result.slice(reader.result.indexOf(",") + 1));
              };
              reader.onerror = () => reject(reader.error);
              reader.readAsDataURL(blob);
            }),
            width,
            height,
          };
        },
        {
          base64: sourceBase64,
          type: contentType,
          maxDimension: maximumDimension,
          imageQuality: quality,
        },
      );
      const bytes = Buffer.from(encoded.base64, "base64");
      if (bytes.length <= maximumPhotoBytes) {
        return { bytes, width: encoded.width, height: encoded.height };
      }
    }
  }
  throw new Error("Photo could not be reduced below 120 KB.");
}

await mkdir(outputDirectory, { recursive: true });
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
const generated: { species: string; bytes: number }[] = [];

try {
  for (const [species, photo] of Object.entries(PLANT_PHOTOS)) {
    const response = await fetch(photo.downloadUrl, {
      headers: {
        "User-Agent": "TinyHabitGarden/1.0 (Wikimedia Commons attribution)",
      },
    });
    if (!response.ok) {
      throw new Error(
        `Could not download ${photo.title}: HTTP ${response.status}.`,
      );
    }
    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.startsWith("image/")) {
      throw new Error(
        `Commons returned ${contentType || "no content type"} for ${photo.title}.`,
      );
    }
    const source = Buffer.from(await response.arrayBuffer());
    const webp = await encodeWebp(page, source, contentType);
    if (webp.width !== photo.width || webp.height !== photo.height) {
      throw new Error(
        `${species} dimensions changed: expected ${photo.width}x${photo.height}, got ${webp.width}x${webp.height}.`,
      );
    }
    await writeFile(
      path.join(outputDirectory, `${species}.webp`),
      webp.bytes,
    );
    generated.push({ species, bytes: webp.bytes.length });
    console.log(
      `${species}: ${webp.width}x${webp.height}, ${webp.bytes.length} bytes`,
    );
  }
} finally {
  await browser.close();
}

const totalBytes = generated.reduce((total, photo) => total + photo.bytes, 0);
if (totalBytes > maximumTotalBytes) {
  throw new Error(
    `Plant photos use ${totalBytes} bytes, above the 3 MB total limit.`,
  );
}
console.log(`Created ${generated.length} WebP photos (${totalBytes} bytes total).`);
