import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const connectionString = process.env.DATABASE_URL?.trim();
if (!connectionString) {
  throw new Error("DATABASE_URL is required to seed games. Copy .env.example to .env and configure PostgreSQL.");
}

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
const games = [
  "Apex Legends",
  "Call of Duty",
  "Counter-Strike 2",
  "Fortnite",
  "Genshin Impact",
  "League of Legends",
  "Minecraft",
  "Overwatch 2",
  "Rocket League",
  "Valorant",
];

function slugify(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

async function main() {
  for (const name of games) {
    const slug = slugify(name);
    await db.game.upsert({ where: { slug }, update: { name }, create: { name, slug } });
  }
  console.info(`Seeded ${games.length} games.`);
}

main()
  .catch((error: unknown) => {
    console.error("Could not seed the game catalog:", error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
