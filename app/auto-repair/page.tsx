import type { Metadata } from "next"
import { cookies } from "next/headers"
import { getPreviewSummaryByAttribution } from "@/lib/previews/repo"
import { AutoRepairSales } from "./AutoRepairSales"

export const metadata: Metadata = {
  title: "Auto Repair Shop Websites & Missed-Call Text-Back | Mechanic Marketing",
  description:
    "Booking-first websites for auto repair shops and mechanics: brake, transmission, diesel, A/C, electrical, body, muffler, tire, alignment and oil change shops. Missed-call text-back, online booking requests and automatic Google review requests.",
  keywords: [
    "auto repair shop website",
    "mechanic website",
    "auto repair marketing",
    "mechanic shop software",
    "missed call text back",
    "brake shop website",
    "transmission shop website",
    "diesel repair website",
    "auto body shop website",
    "tire shop website",
    "auto repair booking",
    "google reviews for mechanics",
  ],
  openGraph: {
    title: "Websites That Book Cars for Auto Repair Shops",
    description: "A booking-first website for your shop, plus missed-call text-back and review requests that run on their own.",
    type: "website",
    url: "https://elevaris.app/auto-repair",
  },
  twitter: {
    card: "summary_large_image",
    title: "Websites That Book Cars for Auto Repair Shops",
    description: "Booking-first websites, missed-call text-back and review requests for mechanics.",
  },
  alternates: { canonical: "https://elevaris.app/auto-repair" },
}

export default async function AutoRepairPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const ref = (await searchParams).ref || (await cookies()).get("elevaris_ref")?.value || ""
  const preview = ref ? await getPreviewSummaryByAttribution(ref).catch(() => null) : null
  return <AutoRepairSales preview={preview} />
}
