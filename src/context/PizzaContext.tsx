"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { MenuItem, Order, Transaction, User } from "../types";
import { useAuth } from "./AuthContext";

interface PizzaContextType {
  items: MenuItem[];
  orders: Order[];
  transactions: Transaction[];
  usersList: User[];
  isLoading: boolean;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  selectedCategory: string;
  setSelectedCategory: (cat: string) => void;
  selectedLocation: string;
  setSelectedLocation: (loc: string) => void;
  sortBy: string;
  setSortBy: (sort: string) => void;
  filteredItems: MenuItem[];
  featuredItems: MenuItem[];
  getItemById: (id: string) => MenuItem | undefined;
  createMenuItem: (
    data: Omit<MenuItem, "_id" | "createdAt">
  ) => Promise<{ success: boolean; message: string }>;
  updateMenuItem: (
    id: string,
    data: Partial<MenuItem>
  ) => Promise<{ success: boolean; message: string }>;
  deleteMenuItem: (
    id: string
  ) => Promise<{ success: boolean; message: string }>;
  placeOrder: (data: {
    itemId: string;
    deliveryDate: string;
    deliveryAddress: string;
    message?: string;
  }) => Promise<{ success: boolean; message: string }>;
  cancelOrder: (
    orderId: string
  ) => Promise<{ success: boolean; message: string }>;
  updateOrderStatus: (
    orderId: string,
    status: "accepted" | "rejected"
  ) => Promise<{ success: boolean; message: string }>;
  adminSetItemStatus: (
    itemId: string,
    status: "approved" | "rejected" | "inactive"
  ) => Promise<{ success: boolean; message: string }>;
  adminToggleUserBlock: (
    userId: string,
    isBlocked: boolean
  ) => Promise<{ success: boolean; message: string }>;
  upgradeToPremium: () => Promise<{
    success: boolean;
    url?: string;
    message: string;
  }>;
  uploadToImgBB: (file: File) => Promise<string>;
}

const PizzaContext = createContext<PizzaContextType | undefined>(undefined);

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

export const PizzaProvider = ({ children }: { children: React.ReactNode }) => {
  const { user, token } = useAuth();
  const [items, setItems] = useState<MenuItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [usersList, setUsersList] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [selectedLocation, setSelectedLocation] = useState<string>("All");
  const [sortBy, setSortBy] = useState<string>("newest");

  const fetchPublicMenu = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/menu`);
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.data)) {
          setItems(data.data);
        }
      }
    } catch (e) {
      console.error("Failed to fetch public menu:", e);
    }
  }, []);

  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      try {
        if (!user || !token) {
          await fetchPublicMenu();
          setOrders([]);
          setTransactions([]);
          setUsersList([]);
          return;
        }

        const headers = { Authorization: `Bearer ${token}` };

        if (user.role === "admin") {
          const [usersRes, itemsRes, txRes] = await Promise.all([
            fetch(`${API_BASE}/admin/users`, { headers }),
            fetch(`${API_BASE}/admin/items`, { headers }),
            fetch(`${API_BASE}/admin/transactions`, { headers }),
          ]);

          if (usersRes.ok) {
            const uData = await usersRes.json();
            if (uData.success && Array.isArray(uData.data)) {
              setUsersList(
                uData.data.map((u: User & { _id?: string }) => ({
                  ...u,
                  id: u.id || String(u._id || ""),
                }))
              );
            }
          }

          if (itemsRes.ok) {
            const iData = await itemsRes.json();
            if (iData.success && Array.isArray(iData.data)) {
              setItems(iData.data);
            }
          }

          if (txRes.ok) {
            const tData = await txRes.json();
            if (tData.success && Array.isArray(tData.data)) {
              setTransactions(tData.data);
            }
          }
        } else if (user.role === "vendor") {
          const [publicRes, vendorItemsRes, ordersRes] = await Promise.all([
            fetch(`${API_BASE}/menu`),
            fetch(`${API_BASE}/vendor/items`, { headers }),
            fetch(`${API_BASE}/vendor/orders`, { headers }),
          ]);

          const mergedMap = new Map<string, MenuItem>();
          if (publicRes.ok) {
            const pData = await publicRes.json();
            if (pData.success && Array.isArray(pData.data)) {
              pData.data.forEach((item: MenuItem) => mergedMap.set(item._id, item));
            }
          }
          if (vendorItemsRes.ok) {
            const vData = await vendorItemsRes.json();
            if (vData.success && Array.isArray(vData.data)) {
              vData.data.forEach((item: MenuItem) => mergedMap.set(item._id, item));
            }
          }
          setItems(Array.from(mergedMap.values()));

          if (ordersRes.ok) {
            const oData = await ordersRes.json();
            if (oData.success && Array.isArray(oData.data)) {
              setOrders(oData.data);
            }
          }
        } else {
          const [publicRes, ordersRes] = await Promise.all([
            fetch(`${API_BASE}/menu`),
            fetch(`${API_BASE}/customer/orders`, { headers }),
          ]);

          if (publicRes.ok) {
            const pData = await publicRes.json();
            if (pData.success && Array.isArray(pData.data)) {
              setItems(pData.data);
            }
          }

          if (ordersRes.ok) {
            const oData = await ordersRes.json();
            if (oData.success && Array.isArray(oData.data)) {
              setOrders(oData.data);
            }
          }
        }
      } catch (e) {
        console.error("Failed to load live data:", e);
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, [user, token, fetchPublicMenu]);

  const filteredItems = items
    .filter((item) => {
      if (item.status !== "approved") return false;

      const matchSearch =
        searchQuery === "" ||
        item.itemName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.location.toLowerCase().includes(searchQuery.toLowerCase());

      const matchCategory =
        selectedCategory === "All" ||
        item.category.toLowerCase() === selectedCategory.toLowerCase();

      const matchLocation =
        selectedLocation === "All" ||
        item.location.toLowerCase().includes(selectedLocation.toLowerCase());

      return matchSearch && matchCategory && matchLocation;
    })
    .sort((a, b) => {
      if (sortBy === "price_asc") return a.price - b.price;
      if (sortBy === "price_desc") return b.price - a.price;
      return 0;
    });

  const featuredItems = items
    .filter((item) => item.status === "approved")
    .sort((a, b) => (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0))
    .slice(0, 6);

  const getItemById = (id: string) => {
    return items.find((item) => item._id === id);
  };

  const createMenuItem = async (data: Omit<MenuItem, "_id" | "createdAt">) => {
    if (!user || user.role !== "vendor" || !token) {
      return { success: false, message: "Only authenticated vendors can create menu items" };
    }

    try {
      const res = await fetch(`${API_BASE}/vendor/items`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(data),
      });
      const resData = await res.json();
      if (res.ok && resData.success) {
        setItems((prev) => [resData.data, ...prev]);
        return { success: true, message: resData.message };
      }
      return { success: false, message: resData.message || "Failed to create menu item" };
    } catch {
      return { success: false, message: "Failed to create menu item" };
    }
  };

  const updateMenuItem = async (id: string, data: Partial<MenuItem>) => {
    if (!user || !token) return { success: false, message: "Unauthorized" };

    try {
      const res = await fetch(`${API_BASE}/vendor/items/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(data),
      });
      const resData = await res.json();
      if (res.ok && resData.success) {
        setItems((prev) =>
          prev.map((item) => (item._id === id ? resData.data : item))
        );
        return { success: true, message: resData.message };
      }
      return { success: false, message: resData.message || "Failed to update item" };
    } catch {
      return { success: false, message: "Failed to update item" };
    }
  };

  const deleteMenuItem = async (id: string) => {
    if (!user || !token) return { success: false, message: "Unauthorized" };

    try {
      const endpoint =
        user.role === "admin"
          ? `${API_BASE}/admin/items/${id}`
          : `${API_BASE}/vendor/items/${id}`;

      const res = await fetch(endpoint, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const resData = await res.json();
      if (res.ok && resData.success) {
        setItems((prev) => prev.filter((item) => item._id !== id));
        return { success: true, message: resData.message || "Menu item deleted successfully" };
      }
      return { success: false, message: resData.message || "Failed to delete menu item" };
    } catch {
      return { success: false, message: "Failed to delete menu item" };
    }
  };

  const placeOrder = async (data: {
    itemId: string;
    deliveryDate: string;
    deliveryAddress: string;
    message?: string;
  }) => {
    if (!user || user.role !== "customer" || !token) {
      return {
        success: false,
        message: "Please sign in as a Customer to place an order.",
      };
    }

    try {
      const res = await fetch(`${API_BASE}/customer/orders`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(data),
      });
      const resData = await res.json();
      if (res.ok && resData.success) {
        setOrders((prev) => [resData.data, ...prev]);
        return { success: true, message: resData.message };
      }
      return {
        success: false,
        message: resData.message || "Failed to place order",
      };
    } catch {
      return { success: false, message: "Error processing order." };
    }
  };

  const cancelOrder = async (orderId: string) => {
    if (!user || !token) return { success: false, message: "Unauthorized" };

    try {
      const res = await fetch(`${API_BASE}/customer/orders/${orderId}/cancel`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
      });
      const resData = await res.json();
      if (res.ok && resData.success) {
        setOrders((prev) =>
          prev.map((o) => (o._id === orderId ? { ...o, status: "cancelled" } : o))
        );
        return { success: true, message: resData.message || "Your order was cancelled." };
      }
      return { success: false, message: resData.message || "Failed to cancel order." };
    } catch {
      return { success: false, message: "Failed to cancel order." };
    }
  };

  const updateOrderStatus = async (
    orderId: string,
    status: "accepted" | "rejected"
  ) => {
    if (!user || !token) return { success: false, message: "Unauthorized" };

    try {
      const res = await fetch(`${API_BASE}/vendor/orders/${orderId}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status }),
      });
      const resData = await res.json();
      if (res.ok && resData.success) {
        setOrders((prev) =>
          prev.map((o) => (o._id === orderId ? { ...o, status } : o))
        );
        return { success: true, message: resData.message || `Order ${status} successfully!` };
      }
      return { success: false, message: resData.message || "Failed to update order status" };
    } catch {
      return { success: false, message: "Failed to update order status" };
    }
  };

  const adminSetItemStatus = async (
    itemId: string,
    status: "approved" | "rejected" | "inactive"
  ) => {
    if (!user || !token) return { success: false, message: "Unauthorized" };

    try {
      const res = await fetch(`${API_BASE}/admin/items/${itemId}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status }),
      });
      const resData = await res.json();
      if (res.ok && resData.success) {
        setItems((prev) =>
          prev.map((item) => (item._id === itemId ? { ...item, status } : item))
        );
        return {
          success: true,
          message: resData.message || `Menu item status updated to ${status}!`,
        };
      }
      return { success: false, message: resData.message || "Failed to update item status" };
    } catch {
      return { success: false, message: "Failed to update item status" };
    }
  };

  const adminToggleUserBlock = async (userId: string, isBlocked: boolean) => {
    if (!user || !token) return { success: false, message: "Unauthorized" };

    try {
      const res = await fetch(`${API_BASE}/admin/users/${userId}/block`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ isBlocked }),
      });
      const resData = await res.json();
      if (res.ok && resData.success) {
        setUsersList((prev) =>
          prev.map((u) => (u.id === userId ? { ...u, isBlocked } : u))
        );
        return {
          success: true,
          message: resData.message || `User ${isBlocked ? "blocked" : "unblocked"} successfully!`,
        };
      }
      return { success: false, message: resData.message || "Failed to update user block status" };
    } catch {
      return { success: false, message: "Failed to update user block status" };
    }
  };

  const upgradeToPremium = async () => {
    if (!user || user.role !== "vendor" || !token) {
      return {
        success: false,
        message: "Only authenticated vendors can subscribe to Premium",
      };
    }

    try {
      const res = await fetch(
        `${API_BASE}/payments/create-checkout-session`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      const data = await res.json();
      if (res.ok && data.url) {
        return {
          success: true,
          url: data.url,
          message: "Redirecting to Stripe...",
        };
      }
      return {
        success: false,
        message: data.message || "Failed to initialize Stripe checkout.",
      };
    } catch {
      return {
        success: false,
        message: "Failed to initialize Stripe checkout.",
      };
    }
  };

  const uploadToImgBB = async (file: File): Promise<string> => {
    const apiKey = process.env.NEXT_PUBLIC_IMGBB_API_KEY;

    if (!apiKey || apiKey === "your_imgbb_api_key_here") {
      throw new Error("ImgBB API key is not configured.");
    }

    const formData = new FormData();
    formData.append("image", file);

    const res = await fetch(`https://api.imgbb.com/1/upload?key=${apiKey}`, {
      method: "POST",
      body: formData,
    });

    const data = await res.json();
    if (res.ok && data.success && data.data?.url) {
      return data.data.url;
    }

    throw new Error(data?.error?.message || "Image upload to ImgBB failed.");
  };

  return (
    <PizzaContext.Provider
      value={{
        items,
        orders,
        transactions,
        usersList,
        isLoading,
        searchQuery,
        setSearchQuery,
        selectedCategory,
        setSelectedCategory,
        selectedLocation,
        setSelectedLocation,
        sortBy,
        setSortBy,
        filteredItems,
        featuredItems,
        getItemById,
        createMenuItem,
        updateMenuItem,
        deleteMenuItem,
        placeOrder,
        cancelOrder,
        updateOrderStatus,
        adminSetItemStatus,
        adminToggleUserBlock,
        upgradeToPremium,
        uploadToImgBB,
      }}
    >
      {children}
    </PizzaContext.Provider>
  );
};

export const usePizza = () => {
  const context = useContext(PizzaContext);
  if (!context) {
    throw new Error("usePizza must be used within a PizzaProvider");
  }
  return context;
};
