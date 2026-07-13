// Built-in textbook library. Every entry was verified live against the
// official servers (ncert.nic.in and samagra.kite.kerala.gov.in) on 2026-07-11.
// NCERT chapter files follow: https://ncert.nic.in/textbook/pdf/<code><NN>.pdf

export type LibraryItem = { title: string; url: string; short?: string };
export type LibraryBook = { name: string; items: LibraryItem[] };
export type LibrarySubject = { name: string; books: LibraryBook[] };
export type LibraryClass = { cls: number; subjects: LibrarySubject[]; note?: string };
export type LibraryBoard = { name: string; classes: LibraryClass[] };

type NcertBook = {
  cls: number;
  subject: string;
  book: string;
  code: string;
  chapters: number;
};

const NCERT_BOOKS: NcertBook[] = [
  // class 8
  { cls: 8, subject: "Science", book: "Science", code: "hesc1", chapters: 13 },
  { cls: 8, subject: "Mathematics", book: "Mathematics", code: "hemh1", chapters: 13 },
  { cls: 8, subject: "English", book: "Honeydew", code: "hehd1", chapters: 8 },
  { cls: 8, subject: "English", book: "It So Happened", code: "heih1", chapters: 8 },
  // class 9
  { cls: 9, subject: "Science", book: "Science", code: "iesc1", chapters: 13 },
  { cls: 9, subject: "Mathematics", book: "Mathematics", code: "iemh1", chapters: 8 },
  { cls: 9, subject: "English", book: "Beehive", code: "iebe1", chapters: 8 },
  // class 10
  { cls: 10, subject: "Science", book: "Science", code: "jesc1", chapters: 13 },
  { cls: 10, subject: "Mathematics", book: "Mathematics", code: "jemh1", chapters: 14 },
  { cls: 10, subject: "English", book: "First Flight", code: "jeff1", chapters: 9 },
  { cls: 10, subject: "English", book: "Footprints Without Feet", code: "jefp1", chapters: 9 },
  // class 11
  { cls: 11, subject: "Physics", book: "Physics Part 1", code: "keph1", chapters: 7 },
  { cls: 11, subject: "Physics", book: "Physics Part 2", code: "keph2", chapters: 7 },
  { cls: 11, subject: "Chemistry", book: "Chemistry Part 1", code: "kech1", chapters: 6 },
  { cls: 11, subject: "Chemistry", book: "Chemistry Part 2", code: "kech2", chapters: 3 },
  { cls: 11, subject: "Biology", book: "Biology", code: "kebo1", chapters: 19 },
  { cls: 11, subject: "Mathematics", book: "Mathematics", code: "kemh1", chapters: 14 },
  { cls: 11, subject: "Computer Science", book: "Computer Science", code: "kecs1", chapters: 11 },
  { cls: 11, subject: "English", book: "Hornbill", code: "kehb1", chapters: 6 },
  { cls: 11, subject: "English", book: "Snapshots", code: "kesp1", chapters: 5 },
  // class 12
  { cls: 12, subject: "Physics", book: "Physics Part 1", code: "leph1", chapters: 8 },
  { cls: 12, subject: "Physics", book: "Physics Part 2", code: "leph2", chapters: 6 },
  { cls: 12, subject: "Chemistry", book: "Chemistry Part 1", code: "lech1", chapters: 5 },
  { cls: 12, subject: "Chemistry", book: "Chemistry Part 2", code: "lech2", chapters: 5 },
  { cls: 12, subject: "Biology", book: "Biology", code: "lebo1", chapters: 13 },
  { cls: 12, subject: "Mathematics", book: "Mathematics Part 1", code: "lemh1", chapters: 6 },
  { cls: 12, subject: "Mathematics", book: "Mathematics Part 2", code: "lemh2", chapters: 7 },
  { cls: 12, subject: "Computer Science", book: "Computer Science", code: "lecs1", chapters: 13 },
  { cls: 12, subject: "English", book: "Flamingo", code: "lefl1", chapters: 8 },
  { cls: 12, subject: "English", book: "Vistas", code: "levt1", chapters: 6 },
];

const SAMAGRA =
  "https://samagra.kite.kerala.gov.in/files/samagra-resource/uploads/tbookscmq";

type KeralaBook = { cls: number; subject: string; book: string; url: string };

function keralaPart1(cls: number, name: string): string {
  return `${SAMAGRA}/Std_${cls}/${name}_Eng_1/${name}_Eng_1.pdf`;
}
function keralaPart2(cls: number, name: string): string {
  return `${SAMAGRA}/VOL_2_${cls}/${name}_English_2/${name}_English_2.pdf`;
}

const KERALA_BOOKS: KeralaBook[] = [
  { cls: 10, subject: "Physics", book: "Physics Part 1", url: keralaPart1(10, "Physics") },
  { cls: 10, subject: "Physics", book: "Physics Part 2", url: keralaPart2(10, "Physics") },
  { cls: 10, subject: "Chemistry", book: "Chemistry Part 1", url: keralaPart1(10, "Chemistry") },
  { cls: 10, subject: "Chemistry", book: "Chemistry Part 2", url: keralaPart2(10, "Chemistry") },
  { cls: 10, subject: "Biology", book: "Biology Part 1", url: keralaPart1(10, "Biology") },
  { cls: 10, subject: "Biology", book: "Biology Part 2", url: keralaPart2(10, "Biology") },
  { cls: 10, subject: "Mathematics", book: "Mathematics Part 1", url: keralaPart1(10, "Mathematics") },
  { cls: 10, subject: "English", book: "English Part 2", url: keralaPart2(10, "English") },
  { cls: 10, subject: "Social Science", book: "Social Science I", url: keralaPart1(10, "SocialScience1") },
  { cls: 10, subject: "Social Science", book: "Social Science II", url: keralaPart1(10, "SocialScience2") },
  { cls: 10, subject: "ICT", book: "ICT Part 1", url: keralaPart1(10, "ICT") },
  { cls: 10, subject: "ICT", book: "ICT Part 2", url: keralaPart2(10, "ICT") },
];

function groupNcert(): LibraryClass[] {
  const classes = new Map<number, Map<string, LibraryBook[]>>();
  for (const b of NCERT_BOOKS) {
    const subjects = classes.get(b.cls) ?? new Map<string, LibraryBook[]>();
    const books = subjects.get(b.subject) ?? [];
    books.push({
      name: b.book,
      items: Array.from({ length: b.chapters }, (_, i) => ({
        title: `${b.book} — Chapter ${i + 1}`,
        url: `https://ncert.nic.in/textbook/pdf/${b.code}${String(i + 1).padStart(2, "0")}.pdf`,
      })),
    });
    subjects.set(b.subject, books);
    classes.set(b.cls, subjects);
  }
  return Array.from(classes.entries())
    .sort(([a], [b]) => a - b)
    .map(([cls, subjects]) => ({
      cls,
      subjects: Array.from(subjects.entries()).map(([name, books]) => ({
        name,
        books,
      })),
    }));
}

function groupKerala(): LibraryClass[] {
  const subjects = new Map<string, LibraryBook[]>();
  for (const b of KERALA_BOOKS) {
    const books = subjects.get(b.subject) ?? [];
    books.push({
      name: b.book,
      items: [{ title: `Kerala Class ${b.cls} — ${b.book}`, url: b.url }],
    });
    subjects.set(b.subject, books);
  }
  return [
    {
      cls: 10,
      subjects: Array.from(subjects.entries()).map(([name, books]) => ({
        name,
        books,
      })),
      note: "Kerala books come as whole-book PDFs. For Plus One / Plus Two science subjects, Kerala follows the NCERT textbooks — use the CBSE / NCERT tab.",
    },
  ];
}

// ---------- CBSE board-exam sample papers ----------
// Official Sample Question Papers + Marking Schemes from cbseacademic.nic.in,
// verified live on 2026-07-11. Pattern:
// /web_material/SQP/Class{X|XII}_{YYYY_YY}/{slug}-SQP.pdf (answers: -MS.pdf)

const SQP_YEARS = ["2025_26", "2024_25", "2023_24"];

const SQP_SUBJECTS_X: Array<[slug: string, label: string]> = [
  ["Science", "Science"],
  ["MathsStandard", "Mathematics (Standard)"],
  ["MathsBasic", "Mathematics (Basic)"],
  ["SocialScience", "Social Science"],
  ["EnglishL", "English (Lang. & Literature)"],
  ["ComputerApplication", "Computer Applications"],
];

const SQP_SUBJECTS_XII: Array<[slug: string, label: string]> = [
  ["Physics", "Physics"],
  ["Chemistry", "Chemistry"],
  ["Biology", "Biology"],
  ["Maths", "Mathematics"],
  ["EnglishCore", "English Core"],
  ["ComputerScience", "Computer Science"],
  ["Economics", "Economics"],
  ["Accountancy", "Accountancy"],
  ["BusinessStudies", "Business Studies"],
  ["Psychology", "Psychology"],
  ["PhysicalEducation", "Physical Education"],
];

// Physical Education has no marking scheme file on the CBSE server.
const SQP_NO_MS = new Set(["PhysicalEducation"]);

function sqpClass(
  romanCls: "X" | "XII",
  cls: number,
  subjects: Array<[string, string]>
): LibraryClass {
  return {
    cls,
    note: "Official CBSE sample papers with marking schemes (answers). Ask the chat tutor to quiz you from a paper, or read the marking scheme to see how answers are graded. Kerala SSLC/HSE papers aren't hotlinkable — download them from pareekshabhavan.kerala.gov.in and upload the PDF.",
    subjects: subjects.map(([slug, label]) => ({
      name: label,
      books: SQP_YEARS.map((year) => {
        const pretty = year.replace("_", "-");
        const base = `https://cbseacademic.nic.in/web_material/SQP/Class${romanCls}_${year}`;
        const items: LibraryItem[] = [
          {
            title: `Class ${cls} ${label} — Sample Paper ${pretty}`,
            url: `${base}/${slug}-SQP.pdf`,
            short: "Paper",
          },
        ];
        if (!SQP_NO_MS.has(slug)) {
          items.push({
            title: `Class ${cls} ${label} — Marking Scheme ${pretty}`,
            url: `${base}/${slug}-MS.pdf`,
            short: "Answers",
          });
        }
        return { name: `Sample Paper ${pretty}`, items };
      }),
    })),
  };
}

export const LIBRARY: LibraryBoard[] = [
  { name: "CBSE / NCERT", classes: groupNcert() },
  { name: "Kerala (SCERT)", classes: groupKerala() },
  {
    name: "📝 Exam Papers",
    classes: [
      sqpClass("X", 10, SQP_SUBJECTS_X),
      sqpClass("XII", 12, SQP_SUBJECTS_XII),
    ],
  },
];

// Hosts the import API is allowed to fetch from (plus anything the user
// pastes manually is separately SSRF-checked).
export const LIBRARY_HOSTS = ["ncert.nic.in", "samagra.kite.kerala.gov.in"];
