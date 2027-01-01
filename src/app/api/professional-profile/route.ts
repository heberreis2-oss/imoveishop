import { NextResponse } from "next/server";
import { getProfessionalProfile } from "@/lib/professional-profile";

export async function GET() {
  return NextResponse.json(await getProfessionalProfile(), { headers: { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600" } });
}
