declare module 'pdf-parse/lib/pdf-parse.js' {
  interface PdfParseResult {
    text: string
    numpages: number
    numrender: number
    info: Record<string, any>
    metadata: any
  }
  const pdfParse: (dataBuffer: Buffer) => Promise<PdfParseResult>
  export default pdfParse
}
