import ExcelJS from "exceljs";
import { getSession } from "@/lib/session";
import { IMPORT_TYPES, MAX_STOCK_IMPORT_ROWS } from "@/lib/stock-import";

// The blank spreadsheet for Impor Stok: headers only on the first sheet (an
// example row left in by mistake would be imported), instructions on the second.
export async function GET() {
  const { profile } = await getSession();
  if (profile?.role !== "master") return new Response("Tidak diizinkan.", { status: 403 });

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Stok");
  const columns = [
    { header: "Inventori", width: 24 },
    { header: "Barang", width: 36 },
    { header: "Lokasi", width: 18 },
    { header: "Jenis Mutasi", width: 24 },
    { header: "Jumlah", width: 10 },
    { header: "Tanggal", width: 13 },
    { header: "Distributor", width: 28 },
    { header: "Unit", width: 22 },
    { header: "Batch", width: 14 },
    { header: "Kedaluwarsa", width: 13 },
    { header: "ID Inventory", width: 14 },
  ];
  sheet.columns = columns;
  sheet.getRow(1).font = { bold: true };
  sheet.views = [{ state: "frozen", ySplit: 1 }];
  sheet.getColumn(6).numFmt = "yyyy-mm-dd";
  sheet.getColumn(10).numFmt = "yyyy-mm-dd";
  sheet.getColumn(9).numFmt = "@"; // batch numbers stay text ("00123")

  // Drop-down for Jenis Mutasi on every row the import accepts.
  const list = `"${IMPORT_TYPES.map((t) => t.label).join(",")}"`;
  for (let r = 2; r <= MAX_STOCK_IMPORT_ROWS + 1; r++) {
    sheet.getCell(r, 4).dataValidation = { type: "list", allowBlank: true, formulae: [list] };
  }

  const help = workbook.addWorksheet("Petunjuk");
  help.columns = [{ width: 26 }, { width: 100 }];
  const lines: [string, string][] = [
    ["Cara memakai", "Isi satu baris per transaksi di sheet \"Stok\", lalu unggah di halaman Impor Stok. Semua baris diperiksa dulu; tidak ada yang tersimpan sebelum Anda menekan Impor."],
    ["Inventori, Barang", "Tulis persis seperti di aplikasi. Barang harus sudah ada di inventori tersebut. Jika nama barang atau inventori dipakai ganda, tambahkan kolom ID Barang / ID Gudang (atau ID Inventory) dari sistem RS."],
    ["ID Inventory", "Opsional. ID Inventory dari sistem RS (seperti di file template stock opname) menentukan barang, inventori dan lokasi sekaligus, jadi kolom Inventori, Barang dan Lokasi boleh dikosongkan."],
    ["Lokasi", "Hanya perlu diisi jika barang yang sama ada di beberapa lokasi dalam satu inventori."],
    ["Jumlah", "Bilangan bulat lebih dari 0, tanpa titik atau koma ribuan."],
    ["Tanggal", "YYYY-MM-DD atau DD/MM/YYYY. Kosong = hari ini. Tidak boleh di masa depan."],
    ["", ""],
    ["Jenis Mutasi", "Kolom yang wajib diisi"],
    ...IMPORT_TYPES.map((t): [string, string] => [
      t.label,
      (t.kind === "unit" ? "Inventori unit rumah sakit. " : "Inventori farmasi. ") +
        (t.needs === "distributor"
          ? "Wajib: Distributor, Batch, Kedaluwarsa."
          : t.needs === "unit"
            ? `Wajib: Unit (${t.value === "in_unit_return" ? "asal" : "tujuan"}). Stok unit ikut ${t.direction === "out" ? "bertambah" : "berkurang"} otomatis.`
            : "Tidak ada kolom tambahan."),
    ]),
    ["", ""],
    ["Catatan", "Stok tidak boleh menjadi minus: jumlah keluar diperiksa terhadap stok sistem, berurutan dari atas ke bawah file. Untuk mengoreksi selisih fisik, gunakan Stock Opname."],
  ];
  lines.forEach((l) => help.addRow(l));
  help.getColumn(2).alignment = { wrapText: true, vertical: "top" };
  help.getColumn(1).alignment = { vertical: "top" };
  help.getRow(8).font = { bold: true };

  const buffer = await workbook.xlsx.writeBuffer();
  return new Response(new Uint8Array(buffer as ArrayBuffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="templat-impor-stok.xlsx"',
      "Cache-Control": "no-store",
    },
  });
}
