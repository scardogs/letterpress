import Image from "next/image";
import Link from "next/link";

export function PrintLink({ code, reads, caption }: { code: string; reads: string; caption: string }) {
  return (
    <Link href={`/print/${code}`} className="group block">
      <Image
        src={`/print/${code}/image?w=480`}
        alt={`Print reading: ${reads}`}
        width={480}
        height={600}
        unoptimized
        className="w-full shadow-[0_3px_8px_rgb(0_0_0/0.35)] transition-transform duration-200 group-hover:-translate-y-1.5"
      />
      <span className="mt-2.5 block text-sm font-semibold underline-offset-4 group-hover:underline">{caption}</span>
    </Link>
  );
}
