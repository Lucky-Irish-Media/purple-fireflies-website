import Navbar from "@/components/Navbar";
import { getActivePrograms } from "@/app/lib/programs";

export default async function NavbarServer() {
  const activePrograms = await getActivePrograms();

  return (
    <Navbar
      programs={activePrograms.map((program) => ({
        href: program.href,
        label: program.publicLabel,
      }))}
    />
  );
}
