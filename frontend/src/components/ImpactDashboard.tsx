import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Droplets, Info, Leaf, PackageCheck, Truck } from "lucide-react";
import type { ImpactAnalytics } from "../types";

interface ImpactDashboardProps {
  impact: ImpactAnalytics | null;
}

export function ImpactDashboard({ impact }: ImpactDashboardProps) {
  if (!impact) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Loading impact analytics...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Portions Delivered</span>
            <PackageCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">
            {impact.total_portions_delivered}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Out of {impact.total_portions_listed} listed ({impact.completed_handovers} handovers)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">CO₂e Prevented (Est.)</span>
            <Leaf className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-emerald-600">
            {impact.co2_prevented_kg} kg
          </p>
          <p className="mt-1 text-xs text-slate-500">Avoided landfill methane</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Water Conserved (Est.)</span>
            <Droplets className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">
            {(impact.water_conserved_liters / 1000).toFixed(1)}k L
          </p>
          <p className="mt-1 text-xs text-slate-500">Embedded agricultural water</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Est. Transport Cost</span>
            <Truck className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">
            ₹{impact.estimated_transport_cost_inr}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Avg collection: {impact.average_collection_minutes} mins
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-4 text-sm font-bold text-slate-900">
            Weekly Listed vs Delivered Portions (Demo Trend)
          </h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={impact.weekly_trend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="day" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="listed"
                  stroke="#94a3b8"
                  fill="#f1f5f9"
                  name="Listed"
                />
                <Area
                  type="monotone"
                  dataKey="delivered"
                  stroke="#10b981"
                  fill="#d1fae5"
                  name="Delivered"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-4 text-sm font-bold text-slate-900">
            Portions by Food Category
          </h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={impact.category_breakdown}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="portions" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Methodology Note */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
        <p>{impact.methodology_note}</p>
      </div>
    </div>
  );
}
