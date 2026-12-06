import type { IconDefinition } from "@fortawesome/free-solid-svg-icons";
import {
	faBagShopping,
	faBolt,
	faBook,
	faCar,
	faFilm,
	faHeartPulse,
	faHouse,
	faTag,
	faUtensils,
} from "@fortawesome/free-solid-svg-icons";

export const CATEGORY_NAMES = [
	"Food",
	"Transport",
	"Shopping",
	"Housing",
	"Bills",
	"Education",
	"Health",
	"Entertainment",
	"Other",
] as const;

export type ExpenseCategory = (typeof CATEGORY_NAMES)[number];

export type ExpenseCategoryOption = {
	id: ExpenseCategory;
	label: ExpenseCategory;
	icon: IconDefinition;
};

export const EXPENSE_CATEGORIES: readonly ExpenseCategoryOption[] = [
	{ id: "Food", label: "Food", icon: faUtensils },
	{ id: "Transport", label: "Transport", icon: faCar },
	{ id: "Shopping", label: "Shopping", icon: faBagShopping },
	{ id: "Housing", label: "Housing", icon: faHouse },
	{ id: "Bills", label: "Bills", icon: faBolt },
	{ id: "Education", label: "Education", icon: faBook },
	{ id: "Health", label: "Health", icon: faHeartPulse },
	{ id: "Entertainment", label: "Entertainment", icon: faFilm },
	{ id: "Other", label: "Other", icon: faTag },
] as const;

export function getCategoryIcon(category: string): IconDefinition {
	return EXPENSE_CATEGORIES.find((item) => item.id === category)?.icon ?? faTag;
}
