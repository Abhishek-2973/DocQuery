import { extractText, getDocumentProxy } from "unpdf";

/** Returns one string per page. */
export async function extractPages(data: Uint8Array): Promise<string[]> {
    const pdf = await getDocumentProxy(data);
    const { text } = await extractText(pdf, { mergePages: false });
    return text;
}