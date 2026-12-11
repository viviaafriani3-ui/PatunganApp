// Tempel alamat kontrak hasil deploy dari Remix
const CONTRACT_ADDRESS = "ISI_ALAMAT_KONTRAK_PATUNGAN";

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
  "function refund()"
];

const $ = (id) => document.getElementById(id);
let contract, user;

async function connect() {
  if (!window.ethereum) return;
  try {
    const provider = new ethers.BrowserProvider(window.ethereum);
    await provider.send("eth_requestAccounts", []);
    const { chainId } = await provider.getNetwork();
    if (chainId !== 11155111n)
      return ($("status").textContent = "Pindahkan wallet ke jaringan Sepolia.");
    if (!ethers.isAddress(CONTRACT_ADDRESS) || (await provider.getCode(CONTRACT_ADDRESS)) === "0x")
      return ($("status").textContent = "Isi CONTRACT_ADDRESS dengan alamat kontrak Patungan di Sepolia.");

    const signer = await provider.getSigner();
    user = await signer.getAddress();
    contract = new ethers.Contract(CONTRACT_ADDRESS, ABI, signer);
    $("alamat").textContent = user;
    await load();
    $("status").textContent = "Wallet terhubung.";
  } catch (e) {
    console.error(e);
    $("status").textContent = "Gagal: " + (e.shortMessage || e.message) + " (cek apakah alamatnya kontrak Patungan, bukan voting)";
  }
}

async function load() {
  const [judul, target, total, batas, cair, punyaku, panitia] = await Promise.all([
    contract.judul(), contract.getFunction("target")(), contract.terkumpul(), contract.batasWaktu(),
    contract.sudahDicairkan(), contract.donasiku(user), contract.panitia()
  ]);
  const selesai = Date.now() / 1000 >= Number(batas);
  const tercapai = total >= target;

  $("judul").textContent = judul;
  $("target").textContent = ethers.formatEther(target);
  $("terkumpul").textContent = ethers.formatEther(total);
  $("punyaku").textContent = ethers.formatEther(punyaku);
  $("bar").value = Number((total * 100n) / target);
  $("batas").textContent = (selesai ? "Ditutup " : "Berakhir ") +
    new Date(Number(batas) * 1000).toLocaleString("id-ID");

  $("btnDonasi").disabled = selesai;
  $("btnRefund").disabled = !(selesai && !tercapai && punyaku > 0n);
  $("btnCairkan").disabled = !(selesai && tercapai && !cair && user === panitia);
}

async function kirim(aksi) {
  try {
    $("status").textContent = "Konfirmasi di wallet kamu...";
    const tx = await aksi();
    $("status").textContent = "Menunggu konfirmasi blok...";
    await tx.wait();
    await load();
    $("status").textContent = "Transaksi berhasil.";
  } catch (e) {
    $("status").textContent = "Gagal: " + (e.reason || e.shortMessage || e.message);
  }
}

$("btnConnect").onclick = connect;
$("btnDonasi").onclick = () => kirim(() => contract.donasi({ value: ethers.parseEther($("jumlah").value) }));
$("btnRefund").onclick = () => kirim(() => contract.refund());
$("btnCairkan").onclick = () => kirim(() => contract.cairkan());
window.ethereum?.on("accountsChanged", connect);
