import { nextpress } from "@/nextpress.config";

const page = nextpress.page.createCatchAllPage();

export default page.Page;
export const generateMetadata = page.generateMetadata;
export const generateStaticParams = page.generateStaticParams;
