'use client';

import { useState, useEffect, useDeferredValue, useMemo } from 'react';
import { productsAPI, scannerAPI, getImageUrl, getOptimizedImageUrl } from '@/lib/api';
import {
  ShoppingBagIcon,
  PlusIcon,
  MinusIcon,
  TrashIcon,
  PencilSquareIcon,
  TicketIcon,
  ArchiveBoxIcon,
  BanknotesIcon,
  XMarkIcon,
  CameraIcon,
  MagnifyingGlassIcon,
  ArrowUturnLeftIcon,
  ShoppingCartIcon,
  CheckCircleIcon,
  DevicePhoneMobileIcon,
  PhotoIcon,
} from '@heroicons/react/24/outline';
import { useToast } from '@/context/ToastContext';
import { useConfirm } from '@/context/ConfirmModalContext';
import { formatCurrency, dateFormatter, timeFormatter } from '@/lib/utils';
import BarcodeScanner from '@/components/BarcodeScanner';
import { io } from 'socket.io-client';
import { QRCodeCanvas } from 'qrcode.react';

const PAYMENT_METHODS = [
  { value: 'CASH', label: 'Dinheiro', short: 'Cash' },
  { value: 'MPESA', label: 'M-Pesa', short: 'M-Pesa' },
  { value: 'EMOLA', label: 'E-Mola', short: 'E-Mola' },
  { value: 'POS', label: 'POS / Cartão', short: 'POS' },
  { value: 'TRANSFER', label: 'Transferência', short: 'Transf.' },
];

const paymentLabel = (method) => PAYMENT_METHODS.find((m) => m.value === method)?.label || method;

export default function ProductsPOSPage() {
  const toast = useToast();
  const { confirm } = useConfirm();

  const [activeTab, setActiveTab] = useState('pos');
  const [products, setProducts] = useState([]);
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [userRole, setUserRole] = useState(null);

  // POS state
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [cart, setCart] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  // Inventory/product modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    commercialName: '',
    description: '',
    price: '',
    stock: '',
    category: '',
    packageSize: '',
    sku: '',
  });
  const [imagePreview, setImagePreview] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);

  // Scanner / pairing
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isPairingOpen, setIsPairingOpen] = useState(false);
  const [sessionId, setSessionId] = useState('');
  const [localIp, setLocalIp] = useState('localhost');

  useEffect(() => {
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    setUserRole(user.role);

    const socketBackendUrl =
      process.env.NEXT_PUBLIC_SOCKET_URL ||
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
        ? `${window.location.protocol}//${window.location.hostname}:3001`
        : window.location.origin);

    const socketInstance = io(socketBackendUrl, { transports: ['websocket', 'polling'] });
    let scannerRoomToken = null;

    const joinRoom = () => {
      if (scannerRoomToken) socketInstance.emit('join-scanner-room', scannerRoomToken);
    };

    socketInstance.on('connect', joinRoom);
    scannerAPI
      .createRoom()
      .then((res) => {
        scannerRoomToken = res.data.roomId;
        setSessionId(scannerRoomToken);
        if (socketInstance.connected) joinRoom();
      })
      .catch((err) => {
        console.error('Failed to create scanner room:', err);
      });

    socketInstance.on('remote-barcode', (code) => {
      setFormData((prev) => ({ ...prev, sku: code }));
      toast.success('Código recebido do telemóvel!');
      setIsPairingOpen(false);
    });

    return () => socketInstance.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [productsRes, salesRes] = await Promise.all([
        productsAPI.list(),
        productsAPI.listSales(),
      ]);
      setProducts(Array.isArray(productsRes.data) ? productsRes.data : []);
      setSales(Array.isArray(salesRes.data) ? salesRes.data : []);

      try {
        const ipRes = await productsAPI.getLocalIP?.();
        if (ipRes?.data?.ip) setLocalIp(ipRes.data.ip);
      } catch (e) {
        // local IP is optional (only for scanner pairing on localhost)
      }
    } catch (error) {
      console.error('Error loading POS data:', error);
      toast.error('Erro ao carregar dados do POS');
    } finally {
      setLoading(false);
    }
  };

  const categories = useMemo(() => {
    const set = new Set();
    products.forEach((p) => {
      const c = (p.category || '').trim();
      if (c) set.add(c);
    });
    return ['ALL', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'ALL' && (p.category || '').trim() !== categoryFilter) return false;
      if (!q) return true;
      const hay = `${p.name || ''} ${p.commercialName || ''} ${p.sku || ''} ${p.category || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [products, deferredSearch, categoryFilter]);

  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);
  const cartTotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity * Number(item.product.price || 0), 0),
    [cart]
  );

  const todayStats = useMemo(() => {
    const today = new Date();
    const y = today.getFullYear();
    const m = today.getMonth();
    const d = today.getDate();
    let total = 0;
    let count = 0;
    for (const sale of sales) {
      const dt = new Date(sale.saleDate);
      if (dt.getFullYear() === y && dt.getMonth() === m && dt.getDate() === d) {
        total += Number(sale.totalAmount || 0);
        count += 1;
      }
    }
    return { total, count };
  }, [sales]);

  const getCartQty = (productId) => cart.find((i) => i.product.id === productId)?.quantity || 0;

  const addToCart = (product) => {
    if (!product || product.stock <= 0) return;
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) {
          toast.warning(`Stock máximo atingido para ${product.name}`);
          return prev;
        }
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const updateCartQty = (productId, delta) => {
    setCart((prev) => {
      const item = prev.find((i) => i.product.id === productId);
      if (!item) return prev;
      const nextQty = item.quantity + delta;
      if (nextQty <= 0) return prev.filter((i) => i.product.id !== productId);
      if (nextQty > item.product.stock) {
        toast.warning(`Stock máximo atingido para ${item.product.name}`);
        return prev;
      }
      return prev.map((i) => (i.product.id === productId ? { ...i, quantity: nextQty } : i));
    });
  };

  const setCartQty = (productId, value) => {
    const qty = parseInt(value, 10);
    setCart((prev) => {
      const item = prev.find((i) => i.product.id === productId);
      if (!item) return prev;
      if (!qty || qty <= 0) return prev.filter((i) => i.product.id !== productId);
      const clamped = Math.min(qty, item.product.stock);
      return prev.map((i) => (i.product.id === productId ? { ...i, quantity: clamped } : i));
    });
  };

  const removeFromCart = (productId) => {
    setCart((prev) => prev.filter((i) => i.product.id !== productId));
  };

  const clearCart = () => setCart([]);

  const handleCheckout = async () => {
    if (cart.length === 0) {
      toast.warning('Adicione produtos ao carrinho antes de finalizar.');
      return;
    }
    setIsCheckingOut(true);
    try {
      const payload = {
        items: cart.map((item) => ({ productId: item.product.id, quantity: item.quantity })),
        paymentMethod,
      };
      const response = await productsAPI.recordSale(payload);
      const total = response?.data?.total ?? cartTotal;
      toast.success(`Venda registada com sucesso! Total: ${formatCurrency(total)}`);
      setCart([]);
      setMobileCartOpen(false);
      await loadData();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Erro ao finalizar venda');
    } finally {
      setIsCheckingOut(false);
    }
  };

  // Product CRUD (inventory)
  const handleOpenModal = (product = null) => {
    if (product) {
      setEditingProduct(product);
      setFormData({
        name: product.name || '',
        commercialName: product.commercialName || '',
        description: product.description || '',
        price: product.price ?? '',
        stock: product.stock ?? '',
        category: product.category || '',
        packageSize: product.packageSize || '',
        sku: product.sku || '',
      });
      setImagePreview(product.photo ? getImageUrl(product.photo) : null);
    } else {
      setEditingProduct(null);
      setFormData({
        name: '',
        commercialName: '',
        description: '',
        price: '',
        stock: '',
        category: '',
        packageSize: '',
        sku: '',
      });
      setImagePreview(null);
    }
    setSelectedFile(null);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const data = new FormData();
      Object.keys(formData).forEach((key) => data.append(key, formData[key]));
      if (selectedFile) data.append('photo', selectedFile);

      if (editingProduct) {
        await productsAPI.update(editingProduct.id, data);
      } else {
        await productsAPI.create(data);
      }
      setIsModalOpen(false);
      await loadData();
      toast.success(editingProduct ? 'Produto atualizado com sucesso!' : 'Produto criado com sucesso!');
    } catch (error) {
      console.error('Error saving product:', error);
      toast.error(error.response?.data?.error || 'Erro ao salvar produto');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (
      await confirm({
        title: 'Eliminar Produto?',
        message: 'Tem a certeza que deseja eliminar este produto? Esta ação não pode ser desfeita.',
        confirmText: 'Eliminar',
        variant: 'danger',
      })
    ) {
      try {
        await productsAPI.delete(id);
        await loadData();
        toast.success('Produto eliminado com sucesso!');
      } catch (error) {
        toast.error(error.response?.data?.error || 'Erro ao eliminar produto');
      }
    }
  };

  const handleScanSuccess = (decodedText) => {
    setFormData((prev) => ({ ...prev, sku: decodedText }));
    setIsScannerOpen(false);
    toast.success('Código lido com sucesso!');
  };

  const handleReverseSale = async (sale) => {
    if (
      await confirm({
        title: 'Reverter Venda?',
        message: `Tem a certeza que deseja reverter a venda de ${sale.quantity}x ${sale.product?.name}? O stock será reposto.`,
        confirmText: 'Reverter',
        variant: 'danger',
      })
    ) {
      try {
        await productsAPI.reverseSale(sale.id);
        await loadData();
        toast.success('Venda revertida com sucesso! Stock reposto.');
      } catch (error) {
        toast.error(error.response?.data?.error || 'Erro ao reverter venda');
      }
    }
  };

  const renderCartPanel = (mobile = false) => (
    <div className="flex flex-col h-full min-h-0">
      <div className="p-5 border-b border-white/10 dark:border-dark-700/50 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-2xl bg-primary-500/10 flex items-center justify-center">
            <ShoppingCartIcon className="h-5 w-5 text-primary-500" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-dark-900 dark:text-white leading-tight">Carrinho</h2>
            <p className="text-xs text-dark-400 font-medium">{cartCount} {cartCount === 1 ? 'item' : 'itens'}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {cart.length > 0 && (
            <button
              onClick={clearCart}
              className="text-[10px] font-bold uppercase tracking-widest text-red-500 hover:text-red-600 px-2 py-1"
            >
              Limpar
            </button>
          )}
          {mobile && (
            <button
              onClick={() => setMobileCartOpen(false)}
              className="p-2 rounded-xl bg-dark-100 dark:bg-dark-800 text-dark-500"
            >
              <XMarkIcon className="h-5 w-5" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-0">
        {cart.length === 0 ? (
          <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center px-6 py-10">
            <div className="h-16 w-16 rounded-3xl bg-dark-100 dark:bg-dark-800 flex items-center justify-center mb-4">
              <ShoppingCartIcon className="h-8 w-8 text-dark-300" />
            </div>
            <p className="font-bold text-dark-700 dark:text-dark-200">Carrinho vazio</p>
            <p className="text-sm text-dark-400 mt-1">Toque num produto para adicionar à venda.</p>
          </div>
        ) : (
          cart.map((item) => {
            const lineTotal = item.quantity * Number(item.product.price || 0);
            return (
              <div
                key={item.product.id}
                className="rounded-2xl border border-white/10 dark:border-dark-700/50 bg-white/40 dark:bg-dark-800/30 p-3"
              >
                <div className="flex items-start gap-3">
                  <div className="h-12 w-12 rounded-xl bg-gray-100 dark:bg-dark-800 overflow-hidden flex items-center justify-center shrink-0">
                    {item.product.photo ? (
                      <img
                        src={getOptimizedImageUrl(item.product.photo, { width: 96, height: 96 })}
                        alt={item.product.name || 'Produto'}
                        className="h-full w-full object-cover"
                        loading="lazy"
                        decoding="async"
                        sizes="48px"
                      />
                    ) : (
                      <ShoppingBagIcon className="h-5 w-5 text-dark-300" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-sm text-dark-900 dark:text-white truncate">{item.product.name}</p>
                    <p className="text-[11px] text-dark-400 font-medium">{formatCurrency(item.product.price)} / un.</p>
                  </div>
                  <button
                    onClick={() => removeFromCart(item.product.id)}
                    className="p-1.5 rounded-lg text-dark-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                    title="Remover"
                  >
                    <XMarkIcon className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-1 bg-dark-50 dark:bg-dark-900/50 rounded-xl p-1 border border-white/10">
                    <button
                      onClick={() => updateCartQty(item.product.id, -1)}
                      className="h-8 w-8 rounded-lg flex items-center justify-center text-dark-600 dark:text-dark-200 hover:bg-white dark:hover:bg-dark-700 transition-colors"
                    >
                      <MinusIcon className="h-4 w-4" />
                    </button>
                    <input
                      type="number"
                      min="1"
                      max={item.product.stock}
                      value={item.quantity}
                      onChange={(e) => setCartQty(item.product.id, e.target.value)}
                      className="w-10 bg-transparent text-center text-sm font-bold text-dark-900 dark:text-white focus:outline-none"
                    />
                    <button
                      onClick={() => updateCartQty(item.product.id, 1)}
                      className="h-8 w-8 rounded-lg flex items-center justify-center text-dark-600 dark:text-dark-200 hover:bg-white dark:hover:bg-dark-700 transition-colors"
                    >
                      <PlusIcon className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="font-black text-primary-600 dark:text-primary-400">{formatCurrency(lineTotal)}</p>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="p-5 border-t border-white/10 dark:border-dark-700/50 space-y-4 bg-white/30 dark:bg-dark-900/20">
        <div>
          <p className="text-[10px] font-bold text-dark-400 uppercase tracking-[0.2em] mb-2">Método de pagamento</p>
          <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-3 xl:grid-cols-5 gap-2">
            {PAYMENT_METHODS.map((method) => (
              <button
                key={method.value}
                type="button"
                onClick={() => setPaymentMethod(method.value)}
                className={`py-2.5 px-2 rounded-xl border text-[10px] font-bold tracking-wide transition-all ${
                  paymentMethod === method.value
                    ? 'bg-dark-950 dark:bg-white text-white dark:text-dark-950 border-transparent shadow-lg'
                    : 'border-white/20 dark:border-dark-700 text-dark-500 hover:border-primary-300'
                }`}
              >
                {method.short}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between py-2">
          <span className="text-sm font-bold text-dark-600 dark:text-dark-300">Total</span>
          <span className="text-2xl font-black text-primary-600 dark:text-primary-400">{formatCurrency(cartTotal)}</span>
        </div>

        <button
          onClick={handleCheckout}
          disabled={isCheckingOut || cart.length === 0}
          className="w-full py-4 rounded-2xl bg-gradient-primary text-white font-bold uppercase tracking-widest text-sm shadow-glow-sm hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 flex items-center justify-center gap-2"
        >
          {isCheckingOut ? (
            <>
              <div className="h-5 w-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              <span>A finalizar...</span>
            </>
          ) : (
            <>
              <CheckCircleIcon className="h-5 w-5" />
              <span>Finalizar Venda</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-dark-900 dark:text-white flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-gradient-primary flex items-center justify-center shadow-glow-sm">
              <ShoppingCartIcon className="h-6 w-6 text-white" />
            </div>
            Ponto de Venda
          </h1>
          <p className="text-gray-500 dark:text-dark-300 mt-2 font-medium">
            Registe vendas rapidamente, controle stock e consulte o histórico.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="card-glass !p-4 min-w-[140px]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-dark-400">Vendas Hoje</p>
            <p className="text-xl font-black text-dark-900 dark:text-white mt-1">{formatCurrency(todayStats.total)}</p>
          </div>
          <div className="card-glass !p-4 min-w-[110px]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-dark-400">Transações</p>
            <p className="text-xl font-black text-dark-900 dark:text-white mt-1">{todayStats.count}</p>
          </div>
          <div className="card-glass !p-4 min-w-[110px] col-span-2 sm:col-span-1">
            <p className="text-[10px] font-bold uppercase tracking-widest text-dark-400">No Carrinho</p>
            <p className="text-xl font-black text-primary-600 dark:text-primary-400 mt-1">{formatCurrency(cartTotal)}</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex bg-white/20 dark:bg-dark-800/30 p-1 rounded-2xl w-full sm:w-fit border border-white/20 dark:border-dark-700/50 backdrop-blur-md overflow-x-auto no-scrollbar">
          {[
            { id: 'pos', label: 'POS', icon: ShoppingCartIcon },
            { id: 'inventory', label: 'Inventário', icon: ArchiveBoxIcon },
            { id: 'sales', label: 'Histórico', icon: TicketIcon },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 sm:px-6 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-300 whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-gradient-primary text-white shadow-lg'
                  : 'text-dark-600 dark:text-dark-200 hover:text-primary-500'
              }`}
            >
              <tab.icon className="h-4 w-4" />
              {tab.label}
              {tab.id === 'pos' && cartCount > 0 && (
                <span className={`ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-black ${activeTab === 'pos' ? 'bg-white/20 text-white' : 'bg-primary-500/10 text-primary-600'}`}>
                  {cartCount}
                </span>
              )}
            </button>
          ))}
        </div>

        {activeTab === 'inventory' && userRole === 'ADMIN' && (
          <button onClick={() => handleOpenModal()} className="btn-primary w-full sm:w-auto justify-center">
            <PlusIcon className="h-5 w-5" />
            Novo Produto
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
        </div>
      ) : activeTab === 'pos' ? (
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_380px] gap-6 items-start">
          {/* Product catalog */}
          <div className="space-y-4 min-w-0">
            <div className="flex flex-col md:flex-row gap-3">
              <div className="flex-1 relative group">
                <MagnifyingGlassIcon className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-dark-300 group-focus-within:text-primary-500 transition-colors" />
                <input
                  type="text"
                  placeholder="Pesquisar produto, categoria ou SKU..."
                  className="input pl-11 bg-white/50 dark:bg-dark-800/50 text-sm h-11 rounded-2xl border-none w-full"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                {search && (
                  <button
                    onClick={() => setSearch('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-dark-400 hover:text-dark-700 hover:bg-white/50"
                  >
                    <XMarkIcon className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Categories */}
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all border ${
                    categoryFilter === cat
                      ? 'bg-primary-500 text-white border-primary-500 shadow-sm'
                      : 'bg-white/40 dark:bg-dark-800/30 text-dark-500 dark:text-dark-300 border-white/20 dark:border-dark-700/50 hover:border-primary-300'
                  }`}
                >
                  {cat === 'ALL' ? 'Todos' : cat}
                </button>
              ))}
            </div>

            {/* Products grid */}
            <div className="grid grid-cols-2 md:grid-cols-3 2xl:grid-cols-4 gap-3 md:gap-4">
              {filteredProducts.map((product) => {
                const inCart = getCartQty(product.id);
                const outOfStock = product.stock <= 0;
                const lowStock = product.stock > 0 && product.stock <= 5;
                return (
                  <button
                    key={product.id}
                    onClick={() => addToCart(product)}
                    disabled={outOfStock}
                    className={`group text-left rounded-3xl border transition-all duration-300 overflow-hidden relative ${
                      outOfStock
                        ? 'opacity-60 cursor-not-allowed bg-white/20 dark:bg-dark-900/20 border-white/10'
                        : inCart > 0
                          ? 'bg-white/70 dark:bg-dark-800/60 border-primary-400/60 shadow-glow-sm ring-1 ring-primary-400/30'
                          : 'bg-white/50 dark:bg-dark-800/30 border-white/20 dark:border-dark-700/40 hover:border-primary-300/60 hover:shadow-premium hover:-translate-y-0.5'
                    }`}
                  >
                    <div className="aspect-[4/3] bg-gray-100 dark:bg-dark-900 flex items-center justify-center overflow-hidden relative">
                      {product.photo ? (
                        <img
                          src={getOptimizedImageUrl(product.photo, { width: 480, height: 360 })}
                          alt={product.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          loading="lazy"
                          decoding="async"
                          fetchPriority="low"
                          sizes="(min-width: 1536px) 20vw, (min-width: 768px) 25vw, 45vw"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-2 text-dark-300 dark:text-dark-600">
                          <ShoppingBagIcon className="h-10 w-10" />
                        </div>
                      )}

                      <div className="absolute top-2 left-2 flex gap-1">
                        {lowStock && !outOfStock && (
                          <span className="px-2 py-1 rounded-lg bg-amber-500/90 text-white text-[9px] font-black uppercase tracking-wider">
                            Pouco stock
                          </span>
                        )}
                        {outOfStock && (
                          <span className="px-2 py-1 rounded-lg bg-red-500/90 text-white text-[9px] font-black uppercase tracking-wider">
                            Esgotado
                          </span>
                        )}
                      </div>

                      {inCart > 0 && (
                        <div className="absolute top-2 right-2 h-7 min-w-7 px-1.5 rounded-full bg-primary-500 text-white text-[11px] font-black flex items-center justify-center shadow-lg">
                          {inCart}
                        </div>
                      )}
                    </div>

                    <div className="p-3 sm:p-4">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-dark-400 truncate">
                        {product.category || 'Sem categoria'}
                      </p>
                      <h3 className="font-bold text-dark-900 dark:text-white text-sm sm:text-base leading-tight mt-1 line-clamp-2 min-h-[2.5rem]">
                        {product.name}
                      </h3>
                      <div className="mt-3 flex items-end justify-between gap-2">
                        <p className="text-base sm:text-lg font-black text-primary-600 dark:text-primary-400 leading-none">
                          {formatCurrency(product.price)}
                        </p>
                        <p className={`text-[11px] font-bold ${outOfStock ? 'text-red-500' : lowStock ? 'text-amber-500' : 'text-green-600 dark:text-green-400'}`}>
                          {product.stock} un.
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {filteredProducts.length === 0 && (
              <div className="card-glass py-16 text-center">
                <ShoppingBagIcon className="h-12 w-12 text-dark-200 dark:text-dark-700 mx-auto mb-4" />
                <p className="text-gray-500 dark:text-dark-300 font-medium">Nenhum produto encontrado.</p>
                {(search || categoryFilter !== 'ALL') && (
                  <button
                    onClick={() => { setSearch(''); setCategoryFilter('ALL'); }}
                    className="mt-4 text-sm font-bold text-primary-500 hover:text-primary-600"
                  >
                    Limpar filtros
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Cart panel (desktop) */}
          <div className="hidden xl:block xl:sticky xl:top-6">
            <div className="card-glass !p-0 overflow-hidden border border-white/20 dark:border-dark-700/50 min-h-[560px] max-h-[calc(100vh-7rem)]">
              {renderCartPanel(false)}
            </div>
          </div>
        </div>
      ) : activeTab === 'inventory' ? (
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="flex-1 relative group">
              <MagnifyingGlassIcon className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-dark-300 group-focus-within:text-primary-500 transition-colors" />
              <input
                type="text"
                placeholder="Pesquisar produtos..."
                className="input pl-11 bg-white/50 dark:bg-dark-800/50 text-sm h-11 rounded-2xl border-none w-full"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
            {products
              .filter((p) => p.name?.toLowerCase().includes(deferredSearch.toLowerCase()))
              .map((product) => (
                <div key={product.id} className="card-glass group overflow-hidden border-none shadow-premium hover:shadow-glow-sm transition-all duration-500 hover:-translate-y-1 !p-3 sm:!p-5">
                  <div className="aspect-square w-full bg-gray-100 dark:bg-dark-900 flex items-center justify-center overflow-hidden rounded-2xl mb-4 relative shadow-inner">
                    {product.photo ? (
                      <img
                        src={getOptimizedImageUrl(product.photo, { width: 640, height: 640 })}
                        alt={product.name}
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                        loading="lazy"
                        decoding="async"
                        fetchPriority="low"
                        sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 90vw"
                        onError={(e) => { e.currentTarget.style.display = 'none'; }}
                      />
                    ) : (
                      <ShoppingBagIcon className="h-12 w-12 text-dark-300 dark:text-dark-700" />
                    )}
                    {userRole === 'ADMIN' && (
                      <div className="absolute top-3 right-3 flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity z-20">
                        <button onClick={() => handleOpenModal(product)} className="p-3 bg-white/90 dark:bg-dark-800/90 backdrop-blur-md rounded-2xl text-blue-500 shadow-lg border border-white/20 active:scale-90 transition-all">
                          <PencilSquareIcon className="h-5 w-5" />
                        </button>
                        <button onClick={() => handleDelete(product.id)} className="p-3 bg-white/90 dark:bg-dark-800/90 backdrop-blur-md rounded-2xl text-red-500 shadow-lg border border-white/20 active:scale-90 transition-all">
                          <TrashIcon className="h-5 w-5" />
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="space-y-1 mb-4">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-dark-400">{product.category || 'Sem categoria'}</p>
                    <h3 className="text-lg font-bold text-dark-900 dark:text-white line-clamp-1">{product.name}</h3>
                    <p className="text-xs text-gray-500 dark:text-dark-300 line-clamp-2 min-h-[2rem]">{product.description || 'Sem descrição'}</p>
                  </div>
                  <div className="flex justify-between items-end bg-dark-50/50 dark:bg-dark-800/30 p-3 rounded-2xl border border-white/10">
                    <div>
                      <p className="text-[9px] font-bold text-dark-400 uppercase tracking-widest mb-0.5">Preço</p>
                      <p className="text-lg font-black text-primary-600 dark:text-primary-400 leading-none">{formatCurrency(product.price)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[9px] font-bold text-dark-400 uppercase tracking-widest mb-0.5">Stock</p>
                      <p className={`text-lg font-bold leading-none ${product.stock <= 5 ? 'text-red-500' : 'text-green-500'}`}>{product.stock}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => { addToCart(product); setActiveTab('pos'); }}
                    disabled={product.stock <= 0}
                    className={`mt-4 w-full py-3 rounded-xl font-bold uppercase tracking-widest text-xs flex items-center justify-center gap-2 transition-all active:scale-95 ${
                      product.stock <= 0
                        ? 'bg-gray-100 dark:bg-dark-800 text-dark-400 cursor-not-allowed'
                        : 'bg-dark-950 dark:bg-white dark:text-dark-950 text-white hover:shadow-glow-sm'
                    }`}
                  >
                    <ShoppingCartIcon className="h-4 w-4" />
                    {product.stock <= 0 ? 'Sem Stock' : 'Adicionar ao POS'}
                  </button>
                </div>
              ))}

            {products.filter((p) => p.name?.toLowerCase().includes(deferredSearch.toLowerCase())).length === 0 && (
              <div className="col-span-full py-20 text-center card-glass">
                <ArchiveBoxIcon className="h-12 w-12 text-dark-200 dark:text-dark-800 mx-auto mb-4" />
                <p className="text-gray-500 dark:text-dark-300 font-medium italic">Nenhum produto encontrado</p>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="flex-1 relative group">
              <MagnifyingGlassIcon className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-dark-300 group-focus-within:text-primary-500 transition-colors" />
              <input
                type="text"
                placeholder="Pesquisar vendas por produto..."
                className="input pl-11 bg-white/50 dark:bg-dark-800/50 text-sm h-11 rounded-2xl border-none w-full"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="card-glass p-0 overflow-hidden border-none shadow-premium">
            <div className="overflow-x-auto relative z-10">
              <div className="table-container p-0 sm:p-4">
                <table className="table min-w-full table-responsive-cards mt-0 border-none">
                  <thead className="bg-dark-900 border-b border-white/10 hidden sm:table-header-group">
                    <tr>
                      <th className="px-6 py-4 text-left text-xs font-bold text-dark-400 uppercase tracking-widest">Data</th>
                      <th className="px-6 py-4 text-left text-xs font-bold text-dark-400 uppercase tracking-widest">Produto</th>
                      <th className="px-6 py-4 text-center text-xs font-bold text-dark-400 uppercase tracking-widest">Qtd</th>
                      <th className="px-6 py-4 text-center text-xs font-bold text-dark-400 uppercase tracking-widest">Total</th>
                      <th className="px-6 py-4 text-right text-xs font-bold text-dark-400 uppercase tracking-widest">Método</th>
                      {userRole === 'ADMIN' && (
                        <th className="px-6 py-4 text-center text-xs font-bold text-dark-400 uppercase tracking-widest">Ações</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10 dark:divide-dark-800/50">
                    {sales
                      .filter((s) => s.product?.name?.toLowerCase().includes(deferredSearch.toLowerCase()))
                      .map((sale) => (
                        <tr key={sale.id} className="hover:bg-white/20 dark:hover:bg-dark-800/10 transition-colors group">
                          <td className="px-6 py-5" data-label="Data">
                            <div className="flex flex-col sm:items-start items-end">
                              <span className="text-xs font-bold text-dark-900 dark:text-white">{dateFormatter.format(new Date(sale.saleDate))}</span>
                              <span className="text-[10px] text-dark-400 opacity-70 uppercase">{timeFormatter.format(new Date(sale.saleDate))}</span>
                            </div>
                          </td>
                          <td className="px-6 py-5" data-label="Produto">
                            <div className="flex items-center">
                              <div className="h-10 w-10 rounded-xl bg-gray-100 dark:bg-dark-800 flex items-center justify-center overflow-hidden mr-3 shadow-sm border border-white/20 shrink-0">
                                {sale.product?.photo ? (
                                  <img
                                    src={getOptimizedImageUrl(sale.product.photo, { width: 80, height: 80 })}
                                    alt={sale.product?.name || 'Produto'}
                                    className="w-full h-full object-cover"
                                    loading="lazy"
                                    decoding="async"
                                    sizes="40px"
                                  />
                                ) : (
                                  <ShoppingBagIcon className="h-5 w-5 text-dark-300" />
                                )}
                              </div>
                              <div className="text-left">
                                <p className="font-bold text-dark-900 dark:text-white leading-tight truncate max-w-[160px] sm:max-w-none">{sale.product?.name}</p>
                                <p className="text-[9px] text-dark-400 font-bold uppercase tracking-widest mt-0.5">Por: {sale.seller?.name?.split(' ')[0] || '—'}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-5 text-center" data-label="Quantidade">
                            <span className="text-xs font-bold text-dark-700 dark:text-dark-200">{sale.quantity} un.</span>
                          </td>
                          <td className="px-6 py-5 text-center" data-label="Total">
                            <span className="text-sm font-black text-primary-600 dark:text-primary-400">{formatCurrency(sale.totalAmount)}</span>
                          </td>
                          <td className="px-6 py-5 text-right" data-label="Método">
                            <span className="px-2.5 py-1 bg-white/50 dark:bg-dark-800/50 border border-white/20 dark:border-dark-700 rounded-lg text-[9px] font-black uppercase tracking-widest text-dark-600 dark:text-dark-300">
                              {paymentLabel(sale.paymentMethod)}
                            </span>
                          </td>
                          {userRole === 'ADMIN' && (
                            <td className="px-6 py-5 text-center" data-label="Ações">
                              <button
                                onClick={() => handleReverseSale(sale)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/50 rounded-xl text-red-600 dark:text-red-400 text-[10px] font-bold uppercase tracking-widest hover:bg-red-100 dark:hover:bg-red-900/40 active:scale-95 transition-all"
                                title="Reverter venda e repor stock"
                              >
                                <ArrowUturnLeftIcon className="h-3.5 w-3.5" />
                                Reverter
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}

                    {sales.filter((s) => s.product?.name?.toLowerCase().includes(deferredSearch.toLowerCase())).length === 0 && (
                      <tr>
                        <td colSpan={userRole === 'ADMIN' ? 6 : 5} className="px-6 py-20 text-center text-gray-400 font-medium italic">
                          Nenhum registo de venda encontrado
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Mobile cart FAB */}
      {activeTab === 'pos' && cartCount > 0 && (
        <button
          onClick={() => setMobileCartOpen(true)}
          className="xl:hidden fixed bottom-6 right-6 z-40 h-14 pl-4 pr-5 rounded-2xl bg-gradient-primary text-white shadow-glow flex items-center gap-3 active:scale-95 transition-transform"
        >
          <div className="relative">
            <ShoppingCartIcon className="h-6 w-6" />
            <span className="absolute -top-2 -right-2 min-w-5 h-5 px-1 rounded-full bg-white text-primary-600 text-[10px] font-black flex items-center justify-center">
              {cartCount}
            </span>
          </div>
          <span className="font-black text-sm">{formatCurrency(cartTotal)}</span>
        </button>
      )}

      {/* Mobile cart drawer */}
      {mobileCartOpen && (
        <div className="fixed inset-0 z-[120] xl:hidden">
          <div className="absolute inset-0 bg-dark-950/60 backdrop-blur-sm" onClick={() => setMobileCartOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 top-16 bg-white/90 dark:bg-dark-900/95 backdrop-blur-2xl rounded-t-[2rem] border-t border-white/20 dark:border-dark-700/50 shadow-2xl overflow-hidden animate-slide-up">
            {renderCartPanel(true)}
          </div>
        </div>
      )}

      {/* Product modal (inventory) */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-end md:items-center justify-center">
          <div className="absolute inset-0 bg-dark-950/60 backdrop-blur-md animate-fade-in" onClick={() => setIsModalOpen(false)} />
          <div className="relative w-full max-w-2xl bg-white/80 dark:bg-dark-900/80 backdrop-blur-3xl rounded-t-[2.5rem] md:rounded-[2.5rem] shadow-glass-premium overflow-hidden animate-slide-up md:animate-scale-in border border-white/40 dark:border-white/10 max-h-[92dvh] overflow-y-auto">
            <div className="p-8 pb-0 flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold text-dark-900 dark:text-white">
                  {editingProduct ? 'Editar Produto' : 'Novo Produto'}
                </h2>
                <p className="text-dark-400 dark:text-dark-300 font-medium mt-1">
                  Preencha as informações do produto para o inventário.
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-3 rounded-2xl bg-dark-100 dark:bg-dark-800 text-dark-500 dark:text-dark-200 hover:scale-110 transition-transform"
              >
                <XMarkIcon className="h-6 w-6" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-8 space-y-6">
              <div className="space-y-4">
                <label className="text-[10px] font-bold text-primary-500 uppercase tracking-[0.2em] px-1">Identificação e Marca</label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <label className="label">Foto do Produto</label>
                    <div
                      className="relative h-40 rounded-3xl border-2 border-dashed border-dark-200 dark:border-dark-700 hover:border-primary-500 transition-colors cursor-pointer group flex flex-col items-center justify-center overflow-hidden bg-gray-50 dark:bg-dark-800/50"
                      onClick={() => document.getElementById('photo-upload').click()}
                    >
                      {imagePreview ? (
                        <div className="relative w-full h-full">
                          <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <CameraIcon className="h-8 w-8 text-white" />
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="p-4 rounded-2xl bg-white dark:bg-dark-800 shadow-sm border border-gray-100 dark:border-dark-700 mb-2 group-hover:scale-110 transition-transform">
                            <PhotoIcon className="h-6 w-6 text-dark-400" />
                          </div>
                          <p className="text-[10px] font-bold text-dark-400 uppercase tracking-widest">Clique para enviar</p>
                        </>
                      )}
                      <input
                        id="photo-upload"
                        type="file"
                        className="hidden"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files[0];
                          if (file) {
                            setSelectedFile(file);
                            setImagePreview(URL.createObjectURL(file));
                          }
                        }}
                      />
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="label flex items-center gap-2">
                        <ShoppingBagIcon className="h-4 w-4 text-dark-400" />
                        Nome do Produto *
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder="Ex: Whey Protein"
                        className="input-glass"
                      />
                    </div>
                    <div>
                      <label className="label flex items-center gap-2">
                        <PlusIcon className="h-4 w-4 text-dark-400" />
                        Nome Comercial / Marca
                      </label>
                      <input
                        type="text"
                        value={formData.commercialName}
                        onChange={(e) => setFormData({ ...formData, commercialName: e.target.value })}
                        placeholder="Ex: Gold Standard"
                        className="input-glass"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <label className="label">Descrição</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Detalhes adicionais sobre o produto..."
                  className="input-glass min-h-[100px] resize-none py-3"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6 bg-gray-50 dark:bg-dark-800/40 rounded-3xl border border-gray-100 dark:border-dark-700/50">
                <div className="space-y-4">
                  <label className="text-[10px] font-bold text-green-500 uppercase tracking-[0.2em]">Preços e Venda</label>
                  <div className="relative group">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-dark-400">
                      <BanknotesIcon className="h-5 w-5" />
                    </div>
                    <input
                      type="number"
                      required
                      min="0"
                      step="0.01"
                      value={formData.price}
                      onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                      placeholder="0.00 MZN"
                      className="input-glass pl-12"
                    />
                  </div>
                </div>
                <div className="space-y-4">
                  <label className="text-[10px] font-bold text-orange-500 uppercase tracking-[0.2em]">Controlo de Stock</label>
                  <div className="relative group">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-dark-400">
                      <ArchiveBoxIcon className="h-5 w-5" />
                    </div>
                    <input
                      type="number"
                      required
                      min="0"
                      step="1"
                      value={formData.stock}
                      onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
                      placeholder="Quantidade inicial"
                      className="input-glass pl-12"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <label className="text-[10px] font-bold text-blue-500 uppercase tracking-[0.2em] px-1">Logística e Categoria</label>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="label">Categoria</label>
                    <input
                      type="text"
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                      placeholder="Suplementos"
                      className="input-glass"
                    />
                  </div>
                  <div>
                    <label className="label">Tamanho / Emb.</label>
                    <input
                      type="text"
                      value={formData.packageSize}
                      onChange={(e) => setFormData({ ...formData, packageSize: e.target.value })}
                      placeholder="900g, 500ml"
                      className="input-glass"
                    />
                  </div>
                  <div>
                    <label className="label">Código (SKU)</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={formData.sku}
                        onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                        placeholder="Opcional"
                        className="input-glass"
                      />
                      <button
                        type="button"
                        onClick={() => setIsScannerOpen(true)}
                        className="p-3 rounded-xl bg-dark-100 dark:bg-dark-800 text-primary-500 hover:scale-110 transition-transform shrink-0"
                        title="Usar Câmara do PC"
                      >
                        <CameraIcon className="h-5 w-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsPairingOpen(true)}
                        className="p-3 rounded-xl bg-primary-100 dark:bg-primary-900/30 text-primary-500 hover:scale-110 transition-transform shrink-0"
                        title="Conectar Telemóvel"
                      >
                        <DevicePhoneMobileIcon className="h-5 w-5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex gap-4 pt-4">
                <button type="button" onClick={() => setIsModalOpen(false)} className="btn-secondary flex-1 py-4">
                  Cancelar
                </button>
                <button type="submit" disabled={isSubmitting} className="btn-primary flex-1 py-4 shadow-glow disabled:opacity-70">
                  {isSubmitting ? (
                    <div className="flex items-center justify-center gap-2">
                      <div className="h-5 w-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>A guardar...</span>
                    </div>
                  ) : (
                    editingProduct ? 'Guardar Alterações' : 'Criar Produto'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pairing Modal */}
      {isPairingOpen && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-dark-950/60 backdrop-blur-md animate-fade-in">
          <div className="relative w-full max-w-sm bg-white/80 dark:bg-dark-900/80 backdrop-blur-3xl rounded-[2.5rem] shadow-glass-premium p-8 text-center animate-scale-in border border-white/40 dark:border-white/10">
            <button
              onClick={() => setIsPairingOpen(false)}
              className="absolute top-6 right-6 p-2 rounded-xl bg-dark-100 dark:bg-dark-800 text-dark-500"
            >
              <XMarkIcon className="h-5 w-5" />
            </button>

            <div className="mb-6 inline-block p-4 rounded-3xl bg-primary-50 dark:bg-primary-900/20">
              <DevicePhoneMobileIcon className="h-12 w-12 text-primary-500" />
            </div>

            <h3 className="text-xl font-bold text-dark-900 dark:text-white mb-2">Conectar Telemóvel</h3>
            <p className="text-sm text-dark-400 dark:text-dark-300 mb-8">
              Leia o QR Code abaixo com o seu telemóvel para o usar como leitor de código de barras.
            </p>

            <div className="bg-white p-6 rounded-3xl inline-block shadow-inner mb-8 border border-gray-100">
              <QRCodeCanvas
                value={
                  typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
                    ? `http://${localIp}:3000/dashboard/scanner?room=${sessionId}`
                    : `${typeof window !== 'undefined' ? window.location.origin : ''}/dashboard/scanner?room=${sessionId}`
                }
                size={200}
                level="H"
                includeMargin={false}
              />
            </div>

            <div className="flex items-center justify-center gap-2 text-xs font-bold text-green-500 uppercase tracking-widest animate-pulse">
              <span className="w-2 h-2 rounded-full bg-green-500" />
              Aguardando scan...
            </div>
          </div>
        </div>
      )}

      {/* Barcode Scanner Modal */}
      {isScannerOpen && (
        <BarcodeScanner
          onScanSuccess={handleScanSuccess}
          onClose={() => setIsScannerOpen(false)}
        />
      )}
    </div>
  );
}
