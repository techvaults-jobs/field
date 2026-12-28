import { cn } from "@/lib/utils";

/** Credit line for openly licensed photos (CC BY-SA asks for author, licence and source). */
export function PhotoCredit({ author, source, className }: { author: string; source: string; className?: string }) {
  return (
    <p className={cn("text-[10px] leading-tight text-white/60", className)}>
      Photo: {author},{" "}
      <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-white">CC BY-SA 4.0</a>, via{" "}
      <a href={source} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-white">Wikimedia Commons</a>
    </p>
  );
}

export const CREDITS = {
  pollingUnit: { author: "Ibukun Emiola", source: "https://commons.wikimedia.org/wiki/File:Area_shot_of_polling_units.jpg" },
  inecRegister: { author: "Iyusuf615", source: "https://commons.wikimedia.org/wiki/File:Voters_Checking_their_names_in_INEC_official_list_at_Pantami,_Gombe.jpg" },
};
