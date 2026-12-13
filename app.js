// ⚠️ TEMPEL ALAMAT HASIL COPY DARI "PATUNGAN AT 0x..." DI REMIX KE SINI:
const ALAMAT = "0x895b1659eAa8Ba016eafaED9341E5E616668b2D5";

const SEPOLIA_CHAIN_ID = 11155111n;

const ABI = [
  "function panitia() view returns (address)",
  "function judul() view returns (string)",
  "function target() view returns (uint256)",
  "function batasWaktu() view returns (uint256)",
  "function terkumpul() view returns (uint256)",
  "function sudahDicairkan() view returns (bool)",
  "function donasiku(address) view returns (uint256)",
  "function donasi() payable",
  "function cairkan()",
  "function refund()",
];

const el = (id) => document.getElementById(id);
const pesan = (teks) => (el("status").textContent = teks);
let dompetRabby, kontrak, akun;

window.addEventListener("eip6963:announceProvider", ({ detail }) => {
  if (detail.info.rdns === "io.rabby") dompetRabby = detail.provider;
});
window.dispatchEvent(new Event("eip6963:requestProvider"));

async function bacaFungsi(nama, fn) {
  try {
    return await fn();
  } catch (e) {
    console.error(`Gagal memanggil ${nama}():`, e);
    const asli = e?.shortMessage || e?.reason || e?.message;
    if (e?.code === "BAD_DATA") {
      throw new Error(
        `Fungsi '${nama}()' tidak ada di kontrak ${ALAMAT}. ` +
          `Kemungkinan alamat lama atau nama fungsi di Solidity berbeda.`
      );
    }
    throw new Error(`Fungsi '${nama}()' gagal dibaca: ${asli}`);
  }
}

async function muatData() {
  const judul = await bacaFungsi("judul", () => kontrak.judul());
  const target = await bacaFungsi("target", () =>
    kontrak.getFunction("target")()
  );
  const total = await bacaFungsi("terkumpul", () => kontrak.terkumpul());
  const batas = Number(
    await bacaFungsi("batasWaktu", () => kontrak.batasWaktu())
  );
  const cair = await bacaFungsi("sudahDicairkan", () =>
    kontrak.sudahDicairkan()
  );
  const punyaku = await bacaFungsi("donasiku", () => kontrak.donasiku(akun));
  const panitia = await bacaFungsi("panitia", () => kontrak.panitia());

  const selesai = Date.now() / 1000 >= batas;
  const tercapai = total >= target;

  el("judul").textContent = judul;
  el("target").textContent = ethers.formatEther(target);
  el("terkumpul").textContent = ethers.formatEther(total);
  el("punyaku").textContent = ethers.formatEther(punyaku);
  el("bar").value = target > 0n ? Number((total * 100n) / target) : 0;

  el("batas").textContent =
    (selesai ? "Ditutup " : "Berakhir ") +
    new Date(batas * 1000).toLocaleString("id-ID");

  const adalahPanitia = akun.toLowerCase() === panitia.toLowerCase();

  // Jelaskan ke pengguna kenapa tombol masih terkunci
  if (!selesai) {
    el("info").textContent =
      "Refund dan pencairan baru bisa setelah waktu patungan berakhir.";
  } else if (!tercapai) {
    el("info").textContent =
      punyaku > 0n
        ? "Target tidak tercapai. Kamu bisa ambil refund."
        : "Target tidak tercapai. Wallet ini tidak punya donasi untuk direfund.";
  } else if (cair) {
    el("info").textContent = "Dana sudah dicairkan.";
  } else {
    el("info").textContent = adalahPanitia
      ? "Target tercapai. Kamu bisa cairkan dana."
      : "Target tercapai. Hanya panitia yang bisa mencairkan dana.";
  }

  el("btnDonasi").disabled = selesai;
  el("btnRefund").disabled = !(selesai && !tercapai && punyaku > 0n);
  el("btnCairkan").disabled = !(selesai && tercapai && !cair && adalahPanitia);
}

async function hubungkan() {
  try {
    if (!ethers.isAddress(ALAMAT)) {
      throw new Error(
        "Alamat kontrak belum diisi dengan benar di baris ke-2 app.js!"
      );
    }

    if (!dompetRabby) {
      window.dispatchEvent(new Event("eip6963:requestProvider"));
      await new Promise((r) => setTimeout(r, 100));
    }

    const dompet = dompetRabby || window.ethereum;
    if (!dompet)
      throw new Error(
        "Wallet tidak terdeteksi. Buka kunci Rabby lalu muat ulang."
      );

    pesan("1/3 Meminta akun, cek popup Rabby...");
    await dompet.request({ method: "eth_requestAccounts" });
    const provider = new ethers.BrowserProvider(dompet);
    const signer = await provider.getSigner();
    akun = signer.address;

    if (ALAMAT.toLowerCase() === akun.toLowerCase()) {
      throw new Error(
        "Alamat di app.js adalah alamat wallet pribadi Anda, bukan alamat kontrak hasil deploy!"
      );
    }

    const network = await provider.getNetwork();
    if (network.chainId !== SEPOLIA_CHAIN_ID) {
      throw new Error(
        "Jaringan di Rabby salah! Pindahkan Rabby ke Sepolia Testnet."
      );
    }

    pesan("2/3 Memeriksa kontrak...");
    const kodeKontrak = await provider.getCode(ALAMAT);
    if (kodeKontrak === "0x") {
      throw new Error(
        "Tidak ada kontrak di alamat tersebut pada jaringan Sepolia. Pastikan Anda sudah klik Deploy di Remix dengan Browser Extension."
      );
    }

    pesan("3/3 Mengambil data patungan...");
    kontrak = new ethers.Contract(ALAMAT, ABI, signer);
    await muatData();

    el("alamat").textContent = "Terhubung: " + akun;
    pesan("✅ Wallet terhubung");
  } catch (e) {
    console.error("Error hubungkan:", e);
    const pesanAsli =
      e?.error?.message ||
      e?.info?.error?.message ||
      e?.reason ||
      e?.shortMessage ||
      e?.message;
    pesan("❌ " + pesanAsli);
  }
}

async function transaksi(aksi) {
  try {
    if (!kontrak) throw new Error("Hubungkan wallet terlebih dahulu.");
    pesan("⏳ Konfirmasi di Rabby, lalu tunggu...");
    const tx = await aksi();
    await tx.wait();
    await muatData();
    pesan("✅ Transaksi berhasil");
  } catch (e) {
    console.error("Error transaksi:", e);
    const detail =
      e?.error?.message ||
      e?.info?.error?.message ||
      e?.reason ||
      e?.shortMessage ||
      e?.message;
    pesan("❌ Gagal: " + detail);
  }
}

el("btnConnect").addEventListener("click", hubungkan);

el("btnDonasi").addEventListener("click", () => {
  const inputRaw = el("jumlah").value.trim().replace(",", ".");
  if (!inputRaw || isNaN(inputRaw) || Number(inputRaw) <= 0) {
    pesan("❌ Masukkan jumlah ETH lebih dari 0.");
    return;
  }
  transaksi(() =>
    kontrak.donasi({
      value: ethers.parseEther(inputRaw),
    })
  );
});

el("btnRefund").addEventListener("click", () =>
  transaksi(() => kontrak.refund())
);

el("btnCairkan").addEventListener("click", () =>
  transaksi(() => kontrak.cairkan())
);

pesan("Siap. Klik Hubungkan wallet.");

// Cek ulang tiap 10 detik supaya tombol berubah sendiri saat waktu habis
setInterval(() => {
  if (kontrak) muatData().catch(console.error);
}, 10000);
