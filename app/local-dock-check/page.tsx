"use client"
import { useState } from "react"
import { MobileBottomNavigation,LiquidNavigationDock } from "@/components/navigation/Navigation"
import { TabWorkspaceContext,matchAppTabPath } from "@/lib/navigation/tab-context"
import { ThemeToggle } from "@/components/ThemeToggle"
import { CategorySelector,DateInput } from "@/components/ui/Inputs"
import { GlassCard,GlassTabs } from "@/components/liquid-glass"
import { FinanceProvider } from "@/lib/finance/client-context"
import { MobileHomeContent, MobileActivityContent, MobileBudgetContent, MobileInsightsContent, MobileSettingsContent } from "@/components/mobile/MobileAppViews"
import { QuickExpenseSheet } from "@/components/expense/QuickExpenseSheet"
import { PrimaryButton } from "@/components/ui/Buttons"
import { BottomSheet } from "@/components/ui/Modal"
export default function LocalCheck(){
const [pathname,go]=useState('/home'),[cat,setCat]=useState(''),[open,setOpen]=useState(false)
return <TabWorkspaceContext.Provider value={{pathname,navigateTab:go,activeTab:matchAppTabPath(pathname),onTabLinkClick:(href,e)=>{e.preventDefault();go(href)}}}>
<main className="mx-auto max-w-xl px-3 py-4 ss-main-mobile-clearance">
<div className="flex items-center justify-between mb-4"><strong>{pathname}</strong><ThemeToggle variant="compact"/><PrimaryButton onClick={()=>setOpen(true)}>Test sheet</PrimaryButton></div>
<FinanceProvider>
{pathname==='/home'?<MobileHomeContent openQuickExpense={()=>setOpen(true)}/>:pathname==='/activity'?<MobileActivityContent openQuickExpense={()=>setOpen(true)}/>:pathname==='/budget'?<MobileBudgetContent/>:pathname==='/insights'?<MobileInsightsContent/>:<MobileSettingsContent/>}
<QuickExpenseSheet open={open} onClose={()=>setOpen(false)} presentation="sheet"/>
</FinanceProvider>
<GlassCard className="mt-4 p-4">
<GlassTabs aria-label="Expense view granularity" value="daily" size="sm" onValueChange={()=>{}} options={[{value:"daily",label:"Daily"},{value:"weekly",label:"Weekly"},{value:"monthly",label:"Monthly"}]}/>
<DateInput label="Date"/>
</GlassCard>
<MobileBottomNavigation/><div className="hidden md:block fixed inset-x-0 bottom-4"><LiquidNavigationDock variant="desktop"/></div>
</main></TabWorkspaceContext.Provider>}
