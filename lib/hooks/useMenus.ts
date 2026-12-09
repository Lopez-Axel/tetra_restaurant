"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  dishesApi,
  menusApi,
  type AddMenuDishRequest,
  type MenuRequest,
  type MenuResponse,
} from "@/lib/api/menus";
import { getErrorMessage } from "@/lib/utils/errors";

export interface OrderCatalogDish {
  id: string;
  name: string;
  sellingPrice?: number;
  available?: boolean;
  menus: string[];
}

export const orderCatalogQueryKeys = {
  menus: ["menus"] as const,
  menuDishes: (menuId: string) => ["menus", menuId, "dishes"] as const,
  dishes: ["dishes"] as const,
  catalog: ["order-catalog"] as const,
};

export const menuQueryKeys = {
  list: ["menus"] as const,
  detail: (menuId: string) => ["menus", "detail", menuId] as const,
  dishes: (menuId: string) => ["menus", menuId, "dishes"] as const,
};

export function useMenus() {
  return useQuery({
    queryKey: orderCatalogQueryKeys.menus,
    queryFn: () => menusApi.list(),
  });
}

export function useMenu(menuId?: string) {
  return useQuery({
    queryKey: menuQueryKeys.detail(menuId ?? ""),
    queryFn: () => menusApi.get(menuId as string),
    enabled: !!menuId,
  });
}

export function useMenuDishes(menuId?: string) {
  return useQuery({
    queryKey: menuQueryKeys.dishes(menuId ?? ""),
    queryFn: () => menusApi.dishes(menuId as string),
    enabled: !!menuId,
  });
}

export function useDishes() {
  return useQuery({
    queryKey: orderCatalogQueryKeys.dishes,
    queryFn: () => dishesApi.list(false),
  });
}

function useInvalidateMenus() {
  const queryClient = useQueryClient();

  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: menuQueryKeys.list }),
      queryClient.invalidateQueries({
        queryKey: orderCatalogQueryKeys.catalog,
      }),
    ]);
}

export function useCreateMenu() {
  const invalidate = useInvalidateMenus();

  return useMutation({
    mutationFn: (body: MenuRequest) => menusApi.create(body),
    onSuccess: async () => {
      await invalidate();
      toast.success("Menú creado");
    },
  });
}

export function useUpdateMenu() {
  const invalidate = useInvalidateMenus();

  return useMutation({
    mutationFn: ({ menuId, body }: { menuId: string; body: MenuRequest }) =>
      menusApi.update(menuId, body),
    onSuccess: async () => {
      await invalidate();
      toast.success("Menú actualizado");
    },
  });
}

export function useDeleteMenu() {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateMenus();

  return useMutation({
    mutationFn: (menuId: string) => menusApi.remove(menuId),
    onSuccess: async (_data, menuId) => {
      queryClient.removeQueries({ queryKey: menuQueryKeys.detail(menuId) });
      queryClient.removeQueries({ queryKey: menuQueryKeys.dishes(menuId) });
      await invalidate();
      toast.success("Menú eliminado");
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, "No se pudo eliminar el menú"));
    },
  });
}

export function useAddMenuDish() {
  const invalidate = useInvalidateMenus();

  return useMutation({
    mutationFn: ({
      menuId,
      body,
    }: {
      menuId: string;
      body: AddMenuDishRequest;
    }) => menusApi.addDish(menuId, body),
    onSuccess: async () => {
      await invalidate();
      toast.success("Plato agregado al menú");
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, "No se pudo agregar el plato"));
    },
  });
}

export function useRemoveMenuDish() {
  const invalidate = useInvalidateMenus();

  return useMutation({
    mutationFn: ({
      menuId,
      menuDishId,
    }: {
      menuId: string;
      menuDishId: string;
    }) => menusApi.removeDish(menuId, menuDishId),
    onSuccess: async () => {
      await invalidate();
      toast.success("Plato retirado del menú");
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, "No se pudo retirar el plato"));
    },
  });
}

function registrationDate(date?: string) {
  const timestamp = date ? Date.parse(date) : NaN;
  return Number.isFinite(timestamp) ? timestamp : Number.MAX_SAFE_INTEGER;
}

// Platos que pueden ordenarse: los que pertenecen a algún menú activo.
export function useOrderCatalog(enabled = true) {
  const menusQuery = useQuery({
    queryKey: orderCatalogQueryKeys.menus,
    queryFn: () => menusApi.list(),
    enabled,
  });
  const dishesQuery = useQuery({
    queryKey: orderCatalogQueryKeys.dishes,
    queryFn: () => dishesApi.list(false),
    enabled,
  });
  const activeMenus = (menusQuery.data ?? []).flatMap((menu: MenuResponse) =>
    menu.active === true && menu.id ? [{ ...menu, id: menu.id }] : []
  );
  const menuIds = activeMenus.map((menu) => menu.id);
  const menuDishesQueries = useQuery({
    queryKey: [...orderCatalogQueryKeys.catalog, [...menuIds].sort()],
    queryFn: () => Promise.all(
      menuIds.map(async (menuId) => ({ menuId, dishes: await menusApi.dishes(menuId) }))
    ),
    enabled: enabled && menuIds.length > 0,
  });

  const dishesById = new Map(dishesQuery.data?.map((dish) => [dish.id, dish]));
  const dishesByMenu = new Map(menuDishesQueries.data?.map(({ menuId, dishes }) => [menuId, dishes]));
  const registrations = activeMenus.flatMap((menu) =>
    (dishesByMenu.get(menu.id) ?? []).map((entry) => ({ menu, entry }))
  ).sort((a, b) =>
    registrationDate(a.entry.addedAt ?? a.entry.createdAt) - registrationDate(b.entry.addedAt ?? b.entry.createdAt) ||
    registrationDate(a.menu.createdAt) - registrationDate(b.menu.createdAt) ||
    a.menu.id.localeCompare(b.menu.id)
  );

  const firstMenuByDish = new Map<string, string>();
  for (const { menu, entry } of registrations) {
    if (entry.dishId && !firstMenuByDish.has(entry.dishId)) {
      firstMenuByDish.set(entry.dishId, menu.id);
    }
  }

  const menuSections = activeMenus.map((menu) => ({
    ...menu,
    dishes: Array.from(new Set((dishesByMenu.get(menu.id) ?? []).map((entry) => entry.dishId)))
      .flatMap((id) => {
        const dish = id ? dishesById.get(id) : undefined;
        return id && dish && firstMenuByDish.get(id) === menu.id ? [{ ...dish, id }] : [];
      }),
  }));

  const catalog: OrderCatalogDish[] = [];
  const seen = new Set<string>();
  for (const group of menuDishesQueries.data ?? []) {
    if (!group.menuId || !menuIds.includes(group.menuId)) continue;
    for (const entry of group.dishes) {
      if (!entry.dishId || seen.has(entry.dishId)) continue;
      seen.add(entry.dishId);
      const dish = dishesById.get(entry.dishId);
      catalog.push({
        id: entry.dishId,
        name: entry.dishName ?? dish?.name ?? "Plato",
        sellingPrice: dish?.sellingPrice,
        available: dish?.available,
        menus: [],
      });
    }
  }

  return {
    menus: menusQuery.data ?? [],
    catalog,
    menuSections,
    async retry() {
      await Promise.all([
        menusQuery.refetch(),
        dishesQuery.refetch(),
        ...(menuIds.length > 0 ? [menuDishesQueries.refetch()] : []),
      ]);
    },
    isLoading:
      menusQuery.isLoading || dishesQuery.isLoading || menuDishesQueries.isLoading,
    isError: menusQuery.isError || dishesQuery.isError || menuDishesQueries.isError,
    activeMenuIds: menuIds,
  };
}
