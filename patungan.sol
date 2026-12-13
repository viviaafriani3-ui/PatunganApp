// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract Patungan {
    address public panitia;
    string public judul;
    uint256 public target;     // dalam wei
    uint256 public batasWaktu; // unix timestamp
    uint256 public terkumpul;
    bool public sudahDicairkan;
    mapping(address => uint256) public donasiku;

    event Donasi(address indexed donatur, uint256 jumlah);
    event Dicairkan(uint256 jumlah);
    event Refund(address indexed donatur, uint256 jumlah);

    constructor(string memory _judul, uint256 _targetWei, uint256 _durasiMenit) {
        require(_targetWei > 0 && _durasiMenit > 0, "Input tidak valid");
        panitia = msg.sender;
        judul = _judul;
        target = _targetWei;
        batasWaktu = block.timestamp + _durasiMenit * 1 minutes;
    }

    function donasi() external payable {
        require(block.timestamp < batasWaktu, "Patungan sudah ditutup");
        require(msg.value > 0, "Donasi harus lebih dari 0");
        donasiku[msg.sender] += msg.value;
        terkumpul += msg.value;
        emit Donasi(msg.sender, msg.value);
    }

    function cairkan() external {
        require(msg.sender == panitia, "Hanya panitia");
        require(block.timestamp >= batasWaktu, "Belum berakhir");
        require(terkumpul >= target, "Target belum tercapai");
        require(!sudahDicairkan, "Sudah dicairkan");

        sudahDicairkan = true;
        uint256 jumlah = address(this).balance;
        (bool ok, ) = panitia.call{value: jumlah}("");
        require(ok, "Transfer gagal");
        emit Dicairkan(jumlah);
    }

    function refund() external {
        require(block.timestamp >= batasWaktu, "Belum berakhir");
        require(terkumpul < target, "Target tercapai, tidak bisa refund");
        uint256 jumlah = donasiku[msg.sender];
        require(jumlah > 0, "Tidak ada donasi");

        donasiku[msg.sender] = 0; // ubah state dulu, baru transfer
        (bool ok, ) = msg.sender.call{value: jumlah}("");
        require(ok, "Transfer gagal");
        emit Refund(msg.sender, jumlah);
    }
}
