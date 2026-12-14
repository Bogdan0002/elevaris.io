import type { AutoCategory } from './auto-presentation'

export interface AutoDemoShop {
  category: AutoCategory
  label: string
  name: string
  services: string[]
}

// Fictional shops for the sales-page demo frame; one per Google mechanic category.
export const AUTO_DEMO_SHOPS: AutoDemoShop[] = [
  { category: 'auto-repair', label: 'General repair', name: 'Main Street Auto Repair', services: ['Check Engine Diagnostics', 'Brake Repair', 'Oil Change', 'A/C Repair', 'Engine Repair', 'Tune-Ups'] },
  { category: 'brake-shop', label: 'Brakes', name: 'Stop Right Brake & Auto', services: ['Brake Pads & Rotors', 'Brake Fluid Flush', 'ABS Diagnostics', 'Caliper Replacement', 'Wheel Alignment'] },
  { category: 'transmission-shop', label: 'Transmission', name: 'Gearhead Transmission', services: ['Transmission Repair', 'Transmission Fluid Service', 'Clutch Replacement', 'Transmission Rebuilds', 'Check Engine Diagnostics'] },
  { category: 'diesel-repair', label: 'Diesel', name: 'Iron Horse Diesel', services: ['Diesel Engine Repair', 'Injector Service', 'Heavy-Duty Truck Repair', 'Check Engine Diagnostics', 'Oil Change'] },
  { category: 'auto-ac', label: 'A/C & heating', name: 'Cool Ride Auto A/C', services: ['AC Recharge', 'A/C Leak Repair', 'Heater Repair', 'Radiator Repair', 'Check Engine Diagnostics'] },
  { category: 'auto-electrical', label: 'Electrical', name: 'Spark Auto Electric', services: ['Battery Replacement', 'Alternator & Starter Repair', 'Wiring Repair', 'Check Engine Diagnostics', 'Headlight Repair'] },
  { category: 'tune-up', label: 'Tune-ups', name: 'Precision Tune & Service', services: ['Tune-Ups', 'Spark Plug Replacement', 'Factory Scheduled Maintenance', 'Oil Change', 'Pre-Purchase Inspection'] },
  { category: 'body-shop', label: 'Body & collision', name: 'Classic Collision Center', services: ['Collision Repair', 'Dent Repair', 'Auto Painting', 'Bumper Repair', 'Windshield Replacement'] },
  { category: 'radiator-repair', label: 'Radiators', name: 'Hot Rod Radiator', services: ['Radiator Repair', 'Coolant Flush', 'Water Pump Replacement', 'Thermostat Replacement', 'AC Recharge'] },
  { category: 'muffler-shop', label: 'Muffler & exhaust', name: 'Quiet Ride Muffler', services: ['Muffler Replacement', 'Exhaust Repair', 'Catalytic Converter Replacement', 'Custom Exhaust', 'Emissions Repair'] },
  { category: 'oil-change', label: 'Oil change', name: 'Quick Lane Oil & Lube', services: ['Oil Change', 'Synthetic Oil Change', 'Fluid Top-Off', 'Filter Replacement', 'Tire Rotation'] },
  { category: 'wheel-alignment', label: 'Alignment', name: 'True Track Alignment', services: ['Wheel Alignment', 'Suspension Repair', 'Shocks & Struts', 'Steering Repair', 'Tire Balancing'] },
  { category: 'tire-shop', label: 'Tires', name: 'Tread Pros Tire & Wheel', services: ['New Tires', 'Tire Rotation & Balancing', 'Flat Repair', 'TPMS Service', 'Wheel Alignment'] },
]

export function autoDemoShop(category: string | undefined): AutoDemoShop {
  return AUTO_DEMO_SHOPS.find((shop) => shop.category === category) || AUTO_DEMO_SHOPS[0]
}
