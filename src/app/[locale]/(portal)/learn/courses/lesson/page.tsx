"use client";

import * as view from "./_page";
import { staticPage } from "@/lib/runtime/static-page";

export default staticPage(view, ["slug", "lessonId"]);
