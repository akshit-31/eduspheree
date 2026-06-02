"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

interface SwitchProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
    checked?: boolean;
    onCheckedChange?: (checked: boolean) => void;
}

const Switch = React.forwardRef<HTMLInputElement, SwitchProps>(
    ({ className, checked = false, onCheckedChange, disabled, ...props }, ref) => {
        return (
            <label 
                style={{ 
                    position: 'relative', display: 'inline-flex', alignItems: 'center', cursor: disabled ? 'not-allowed' : 'pointer',
                    opacity: disabled ? 0.5 : 1
                }}
                className={className}
            >
                <input
                    type="checkbox"
                    style={{ position: 'absolute', opacity: 0, width: 0, height: 0 }}
                    checked={checked}
                    disabled={disabled}
                    onChange={(e) => {
                        if (onCheckedChange) onCheckedChange(e.target.checked);
                    }}
                    ref={ref}
                    {...props}
                />
                <div 
                    style={{
                        width: '44px', height: '24px', borderRadius: '9999px',
                        backgroundColor: checked ? '#3b82f6' : '#cbd5e1', // Explicit blue or gray
                        transition: 'background-color 0.2s',
                        position: 'relative'
                    }}
                >
                    <div 
                        style={{
                            position: 'absolute', top: '2px', left: '2px',
                            width: '20px', height: '20px', borderRadius: '50%',
                            backgroundColor: '#ffffff',
                            boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
                            transform: checked ? 'translateX(20px)' : 'translateX(0)',
                            transition: 'transform 0.2s'
                        }}
                    />
                </div>
            </label>
        )
    }
)
Switch.displayName = "Switch"

export { Switch }
