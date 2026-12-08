import ExcelJS from "exceljs";
import { getSession } from "@/lib/session";
import { MAX_UNIT_ITEM_ROWS } from "@/lib/unit-items";

// The blank spreadsheet for Impor Item Unit: headers only on the first sheet
// (an example row left in by mistake would be imported), instructions on the second.
export async function GET() {
  const { profile } = await getSession();
  if (profile?.role !== "master") return new Response("Tidak diizinkan.", { status: 403 });

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Item Unit");
  sheet.columns = [
    { header: "Inventori", width: 28 },
    { header: "Barang", width: 48 },
    { header: "ID Barang", width: 12 },
    { header: "Stok Awal", width: 12 },
    { header: "Satuan", width: 12 },
  ];
  sheet.getRow(1).font = { bold: true };
  sheet.views = [{ state: "frozen", ySplit: 1 }];

  const help = workbook.addWorksheet("Petunjuk");
  help.columns = [{ width: 22 }, { width: 100 }];
  const lines: [string, string][] = [
    ["Cara memakai", 'Isi satu baris per item yang dipegang sebuah unit di sheet "Item Unit", lalu unggah di halaman Impor Item Unit. Semua baris diperiksa dulu; tidak ada yang tersimpan sebelum Anda menekan Tambahkan.'],
    ["Inventori", "Nama inventori unit persis seperti di aplikasi (misalnya Laboratorium). Boleh dikosongkan jika Anda memilih satu inventori tujuan di halaman impor. Beberapa unit dalam satu file boleh."],
    ["Barang", "Nama barang. Jika barang belum ada di katalog, barang ini ditambahkan ke katalog dengan nama tersebut (produsen: NON PRODUSEN). Jika sudah ada, tulis persis seperti di katalog."],
    ["ID Barang", "Opsional. ID Barang dari sistem RS (seperti di file template stock opname). Jika diisi, dipakai lebih dulu daripada nama, dan kolom Barang boleh dikosongkan. Wajib jika ada beberapa barang bernama sama. Barang baru disimpan dengan ID ini, sehingga impor berikutnya mengenalinya."],
    ["Stok Awal", "Opsional. Bilangan bulat 0 atau lebih, tanpa titik atau koma ribuan. Kosong = 0. Petugas unit memastikan atau mengganti angka ini saat mencatat pemakaian pertama item itu (kolom Stok awal), tanpa menunggu stock opname."],
    ["Satuan", "Opsional. Satuan jual (misalnya Tablet, Tube, PCS), hanya dipakai untuk barang baru. Kosong = tanpa satuan."],
    ["", ""],
    ["Catatan", `Item yang sudah ada di inventori unit dilewati (stok tidak diubah), jadi file yang sama aman diunggah dua kali. Maksimal ${MAX_UNIT_ITEM_ROWS} baris per impor. Hanya inventori unit yang diterima, bukan inventori farmasi.`],
  ];
  lines.forEach((l) => help.addRow(l));
  help.getColumn(2).alignment = { wrapText: true, vertical: "top" };
  help.getColumn(1).alignment = { vertical: "top" };

  const buffer = await workbook.xlsx.writeBuffer();
  return new Response(new Uint8Array(buffer as ArrayBuffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="templat-impor-item-unit.xlsx"',
      "Cache-Control": "no-store",
    },
  });
}
