// MONSTER MENU — entrypoint penyerahan (Node 22, hanya standard library).
//
// Game-nya sendiri hidup sebagai file statis di folder game/ di samping file
// ini (dibuka browser desktop secara offline, mulai dari game/index.html),
// dan gambar promosinya ada di screenshots/. Tugas program kecil ini cuma
// tiga: menyalin kedua folder itu ke direktori output, meminta library
// vendor make.fun merangkumnya menjadi dossier.json, lalu melaporkan ukuran
// dossier yang tertulis. Kalau library menolak entry ini, program tidak
// berhenti pada penolakan pertama saja: ia memeriksa ulang pohon game/ dan
// screenshots/ sendiri supaya SEMUA batas yang dilanggar disebut sekaligus
// dalam satu laporan, bukan ditemukan satu-satu lewat percobaan berulang.
//
// Menjalankan secara lokal:
//   node serve.ts                                  (main di http://localhost:8080)
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Di lingkungan grader, MAKEFUN_OUTPUT_DIR tidak diset dan output-nya /output.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

// Batas persis yang dipakai scorer kompetisi ini. text_max_bytes menentukan
// seberapa banyak teks sumber yang masuk dossier; sisanya adalah pagar
// penolakan — entry yang melewatinya ditolak scorer, jadi program ini pun
// harus gagal di sini, bukan lolos diam-diam lalu mati di grader.
const LIMITS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Angka dengan pemisah ribuan supaya laporan pelanggaran gampang dibaca. */
function grouped(value: number): string {
  return value.toLocaleString('en-US');
}

/** True bila path ada dan berupa direktori (link ke direktori tidak dihitung). */
function isPlainDirectory(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Jalan menyusuri pohon game/ yang sudah tersalin ke output dan catat setiap
 * pelanggaran batas ke `problems`: jumlah entry (file + direktori) di atas
 * game_max_files, total byte file di atas game_max_bytes, path relatif yang
 * lebih panjang dari game_path_max_bytes byte UTF-8, index.html yang hilang
 * dari root game/, serta symbolic link / file spesial apa pun (pohon game
 * hanya boleh berisi file dan direktori biasa). Semua pelanggaran dikumpulkan,
 * tidak berhenti di yang pertama.
 */
function auditGameTree(gameDir: string, problems: string[]): void {
  if (!isPlainDirectory(gameDir)) {
    problems.push('game/ tidak ada atau bukan direktori (game adalah direktori file statis, index.html di root-nya)');
    return;
  }

  const maxEntries = LIMITS.game_max_files ?? Number.POSITIVE_INFINITY;
  const maxTotalBytes = LIMITS.game_max_bytes ?? Number.POSITIVE_INFINITY;
  const maxPathBytes = LIMITS.game_path_max_bytes ?? Number.POSITIVE_INFINITY;

  let entryCount = 0;
  let totalBytes = 0;
  let sawIndexPage = false;
  const oversizedFiles: { rel: string; bytes: number }[] = [];

  const visit = (relDir: string): void => {
    let names: string[];
    try {
      names = readdirSync(relDir === '' ? gameDir : join(gameDir, relDir));
    } catch {
      problems.push(`game/${relDir === '' ? '' : `${relDir}/`} tidak bisa dibaca`);
      return;
    }
    for (const name of names) {
      const rel = relDir === '' ? name : `${relDir}/${name}`;
      entryCount += 1;

      const pathBytes = Buffer.byteLength(rel, 'utf8');
      if (pathBytes > maxPathBytes) {
        problems.push(
          `game/${rel}: path sepanjang ${grouped(pathBytes)} byte, melewati batas ${grouped(maxPathBytes)} byte (game_path_max_bytes)`,
        );
      }

      let stat;
      try {
        stat = lstatSync(join(gameDir, rel));
      } catch {
        problems.push(`game/${rel}: tidak bisa dibaca`);
        continue;
      }

      if (stat.isDirectory()) {
        visit(rel);
      } else if (stat.isFile()) {
        totalBytes += stat.size;
        oversizedFiles.push({ rel, bytes: stat.size });
        if (rel === 'index.html') sawIndexPage = true;
      } else {
        problems.push(
          `game/${rel}: symbolic link atau file spesial (game/ hanya boleh berisi file dan direktori biasa)`,
        );
      }
    }
  };
  visit('');

  if (entryCount > maxEntries) {
    problems.push(
      `game/ berisi ${grouped(entryCount)} file dan direktori, melewati batas ${grouped(maxEntries)} (game_max_files)`,
    );
  }
  if (totalBytes > maxTotalBytes) {
    const biggest = oversizedFiles
      .sort((a, b) => b.bytes - a.bytes)
      .slice(0, 3)
      .map((f) => `game/${f.rel} (${grouped(f.bytes)} byte)`)
      .join(', ');
    problems.push(
      `file-file game/ totalnya ${grouped(totalBytes)} byte, melewati batas ${grouped(maxTotalBytes)} byte (game_max_bytes); yang terbesar: ${biggest}`,
    );
  }
  if (!sawIndexPage) {
    problems.push('game/index.html hilang (halaman yang dibuka browser, harus ada di root game/)');
  }
}

/**
 * Periksa folder screenshots/ hasil salinan: jumlah gambar biasa (nama tidak
 * diawali titik) tidak boleh melewati batas jumlah, dan tiap gambar tidak
 * boleh melewati batas byte per file. Setiap file yang kegedean disebut
 * namanya sendiri-sendiri, bukan cuma yang pertama ketemu.
 */
function auditScreenshots(shotsDir: string, problems: string[]): void {
  if (!isPlainDirectory(shotsDir)) {
    problems.push('screenshots/ tidak ada atau bukan direktori (isinya gambar PNG/JPEG, yang pertama menurut nama adalah cover)');
    return;
  }

  const maxCount = LIMITS.screenshots?.max ?? Number.POSITIVE_INFINITY;
  const maxEachBytes = LIMITS.screenshots?.max_bytes ?? Number.POSITIVE_INFINITY;

  let imageNames: string[];
  try {
    imageNames = readdirSync(shotsDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
      .map((entry) => entry.name)
      .sort();
  } catch {
    problems.push('screenshots/ tidak bisa dibaca');
    return;
  }

  if (imageNames.length === 0) {
    problems.push('screenshots/ tidak berisi gambar apa pun (yang pertama menurut nama adalah cover)');
  }
  if (imageNames.length > maxCount) {
    problems.push(
      `screenshots/ berisi ${grouped(imageNames.length)} file, melewati batas ${grouped(maxCount)} (screenshots.max): ${imageNames.join(', ')}`,
    );
  }
  for (const name of imageNames) {
    let bytes: number;
    try {
      bytes = lstatSync(join(shotsDir, name)).size;
    } catch {
      problems.push(`screenshots/${name}: tidak bisa dibaca`);
      continue;
    }
    if (bytes > maxEachBytes) {
      problems.push(
        `screenshots/${name}: ${grouped(bytes)} byte, melewati batas ${grouped(maxEachBytes)} byte per gambar (screenshots.max_bytes)`,
      );
    }
  }
}

/** Semua pelanggaran batas yang bisa ditemukan di direktori output, sekaligus. */
function collectProblems(outputDir: string): string[] {
  const problems: string[] = [];
  auditGameTree(join(outputDir, 'game'), problems);
  auditScreenshots(join(outputDir, 'screenshots'), problems);
  return problems;
}

/**
 * Salin bahan entry dari samping file ini ke direktori output: game/ selalu,
 * screenshots/ bila foldernya ada (folder tujuan tetap dibuat kosong bila
 * tidak ada, supaya pemeriksaan berikutnya melaporkan ketiadaannya dengan
 * jelas alih-alih gagal di tengah penyalinan).
 */
function stageEntry(repoRoot: string, outputDir: string): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  const shotsSource = join(repoRoot, 'screenshots');
  if (existsSync(shotsSource)) {
    cpSync(shotsSource, join(outputDir, 'screenshots'), { recursive: true });
  }
}

function main(): void {
  const repoRoot = fileURLToPath(new URL('.', import.meta.url));
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

  stageEntry(repoRoot, outputDir);

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(outputDir, LIMITS);
  } catch (err) {
    // Penolakan dossier adalah kegagalan entry, bukan crash program: laporkan
    // pesan library-nya plus hasil audit sendiri yang menyebut semua batas
    // yang dilanggar, lalu keluar dengan kode 1. Error lain (bug, disk penuh,
    // dan sebagainya) diteruskan apa adanya supaya tidak tertelan diam-diam.
    if (!(err instanceof DossierError)) throw err;
    console.error(`MONSTER MENU: dossier.json tidak ditulis — ${err.message}`);
    const problems = collectProblems(outputDir);
    if (problems.length === 0) {
      console.error('  audit lokal tidak menemukan pelanggaran batas; penolakan di atas adalah satu-satunya alasan.');
    } else {
      console.error(`  audit lokal menemukan ${problems.length} masalah:`);
      for (const problem of problems) console.error(`  - ${problem}`);
    }
    process.exitCode = 1;
    return;
  }

  const dossierPath = join(outputDir, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  console.log(`MONSTER MENU: dossier.json tertulis, ${grouped(dossier.length)} byte -> ${dossierPath}`);
}

main();
