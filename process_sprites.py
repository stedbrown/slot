import os
from PIL import Image
from rembg import remove, new_session

def process_symbol(input_path, output_path, session):
    print(f"Processing: {input_path}")
    
    try:
        # Read the image
        input_image = Image.open(input_path).convert("RGBA")
    except Exception as e:
        print(f"Error: Could not read {input_path}")
        return

    # Apply alpha matting (using standard U-2-Net inference for speed)
    output_image = remove(
        input_image, 
        session=session, 
        alpha_matting=False
    )
    
    # Smart Trimming using Pillow's getbbox()
    print("  Trimming to bounding box with padding...")
    
    # getbbox() returns a 4-tuple defining the left, upper, right, and lower pixel coordinate
    # based on the alpha channel if available, or non-zero pixels.
    bbox = output_image.getbbox()
    
    if bbox:
        # Add 2px padding
        padding = 2
        width, height = output_image.size
        
        left, upper, right, lower = bbox
        
        # Apply padding while respecting image bounds
        left = max(0, left - padding)
        upper = max(0, upper - padding)
        right = min(width, right + padding)
        lower = min(height, lower + padding)
        
        # Crop the image
        cropped_img = output_image.crop((left, upper, right, lower))
        
        # Save as PNG
        cropped_img.save(output_path, "PNG")
        print(f"  Saved to: {output_path}")
    else:
        print("  Warning: No non-transparent pixels found. Image might be completely transparent.")

if __name__ == "__main__":
    # Ensure directories exist
    os.makedirs('output/symbols', exist_ok=True)
    os.makedirs('output/background', exist_ok=True)
    
    # Setup rembg session
    print("Initializing rembg session...")
    session = new_session('u2net')
    
    # Defining mappings
    brain_dir = '/Users/ste/.gemini/antigravity/brain/8dd79b57-925d-471c-a4ba-fd8ec03bd351'
    
    symbol_mappings = [
        ("bell_gold_1771809880538.png", "output/symbols/bell_gold.png"),
        ("cherries_crystal_1771809898430.png", "output/symbols/cherries_crystal.png"),
        ("seven_neon_red_1771809915313.png", "output/symbols/seven_neon_red.png"),
        ("diamond_1771809931943.png", "output/symbols/diamond.png"),
        ("chip_black_1771809945153.png", "output/symbols/chip_black.png")
    ]
    
    # Process symbols
    print("\n--- Processing Symbols ---")
    for raw_name, out_path in symbol_mappings:
        raw_path = os.path.join(brain_dir, raw_name)
        if os.path.exists(raw_path):
            process_symbol(raw_path, out_path, session)
        else:
            print(f"Skipping {raw_name}, file not found")
            
    # Process background - no alpha matting needed, just copy
    print("\n--- Processing Background ---")
    bg_raw_path = os.path.join(brain_dir, "vegas_casino_bg_1771809867955.png")
    bg_out_path = "output/background/vegas_casino_bg.png"
    if os.path.exists(bg_raw_path):
        import shutil
        shutil.copy2(bg_raw_path, bg_out_path)
        print(f"Copied background to: {bg_out_path}")
        
    print("\nDone!")
