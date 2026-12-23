import type { Metadata } from "next";
import V from "@/views/StudentsView";
export const metadata: Metadata = { title: "Students" };
export default function Page() { return <V />; }
