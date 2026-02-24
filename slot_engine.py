import secrets

# ---------------------------------------------------------
# 1. SETUP & CONSTANTS
# ---------------------------------------------------------
# Map asset filenames to internal IDs
ID_CHIP = 0      # chip_black.png
ID_CHERRY = 1    # cherries_crystal.png
ID_BELL = 2      # bell_gold.png
ID_SEVEN = 3     # seven_neon_red.png
ID_DIAMOND = 4   # diamond.png (Scatter)

# Human readable names for terminal testing
SYMBOL_NAMES = {
    ID_CHIP: "CHIP",
    ID_CHERRY: "CHERRY",
    ID_BELL: "BELL",
    ID_SEVEN: "SEVEN",
    ID_DIAMOND: "DIAMOND"
}

# ---------------------------------------------------------
# 2. REEL STRIPS (High Volatility Setup)
# ---------------------------------------------------------
# Simulating physical reel strips of varying lengths.
# High Volatility: Many blanks/low symbols, rare high symbols.
# Scatter (Diamond) is present 1-2 times per reel to make 3+ scatters rare (approx 1/150 spins).
REEL_STRIPS = [
    # Reel 1 (Length: 50)
    [ID_CHIP]*20 + [ID_CHERRY]*15 + [ID_BELL]*10 + [ID_SEVEN]*3 + [ID_DIAMOND]*2,
    # Reel 2 (Length: 55)
    [ID_CHIP]*22 + [ID_CHERRY]*18 + [ID_BELL]*11 + [ID_SEVEN]*3 + [ID_DIAMOND]*1,
    # Reel 3 (Length: 60)
    [ID_CHIP]*25 + [ID_CHERRY]*20 + [ID_BELL]*10 + [ID_SEVEN]*3 + [ID_DIAMOND]*2,
    # Reel 4 (Length: 55)
    [ID_CHIP]*22 + [ID_CHERRY]*18 + [ID_BELL]*11 + [ID_SEVEN]*3 + [ID_DIAMOND]*1,
    # Reel 5 (Length: 60)
    [ID_CHIP]*25 + [ID_CHERRY]*20 + [ID_BELL]*10 + [ID_SEVEN]*3 + [ID_DIAMOND]*2
]

# Shuffle the strips once at startup to randomize the initial distribution
for strip in REEL_STRIPS:
    # We use random.shuffle here just for initial setup, actual spins use secrets
    import random
    random.shuffle(strip)

# ---------------------------------------------------------
# 3. PAYLINES & PAYTABLE
# ---------------------------------------------------------
# 10 Standard Paylines (defined by row index 0,1,2 for each of the 5 columns)
PAYLINES = [
    [1, 1, 1, 1, 1], # Line 1: Middle row
    [0, 0, 0, 0, 0], # Line 2: Top row
    [2, 2, 2, 2, 2], # Line 3: Bottom row
    [0, 1, 2, 1, 0], # Line 4: V-shape down
    [2, 1, 0, 1, 2], # Line 5: V-shape up
    [1, 0, 0, 0, 1], # Line 6: M-shape top
    [1, 2, 2, 2, 1], # Line 7: W-shape bottom
    [0, 0, 1, 2, 2], # Line 8: Step down
    [2, 2, 1, 0, 0], # Line 9: Step up
    [1, 2, 1, 0, 1]  # Line 10: Zig-zag
]

# Multipliers based on (Symbol ID, Consecutive Count)
PAYTABLE = {
    # Low Value
    (ID_CHIP, 3): 5,   (ID_CHIP, 4): 20,   (ID_CHIP, 5): 50,
    (ID_CHERRY, 3): 5, (ID_CHERRY, 4): 20, (ID_CHERRY, 5): 50,
    # Medium Value
    (ID_BELL, 3): 10,  (ID_BELL, 4): 50,   (ID_BELL, 5): 200,
    # High Value
    (ID_SEVEN, 3): 50, (ID_SEVEN, 4): 200, (ID_SEVEN, 5): 1000,
}

# ---------------------------------------------------------
# 4. ENGINE CORE FUNCTIONS
# ---------------------------------------------------------

def spin_reels():
    """
    Simulates a slot spin using cryptographically secure RNG.
    Returns a 3x5 matrix (list of 3 rows, each containing 5 symbols).
    """
    matrix = [[0 for _ in range(5)] for _ in range(3)]
    
    for col in range(5):
        strip = REEL_STRIPS[col]
        strip_len = len(strip)
        
        # Secure RNG stop position (0 to len-1)
        stop_idx = secrets.randbelow(strip_len)
        
        # Fill the 3 rows for this column, wrapping around if necessary
        for row in range(3):
            symbol_idx = (stop_idx + row) % strip_len
            matrix[row][col] = strip[symbol_idx]
            
    return matrix

def check_wins(matrix):
    """
    Evaluates the 3x5 matrix against the 10 paylines and checks for scatter bonuses.
    Returns total multiplier won and details of the winning lines.
    """
    total_win = 0
    win_details = []
    
    # 1. Evaluate Paylines (Left to Right consecutive)
    for line_idx, line in enumerate(PAYLINES):
        # Extract the sequence of 5 symbols for this line
        symbols_on_line = [matrix[row][col] for col, row in enumerate(line)]
        
        first_symbol = symbols_on_line[0]
        consecutive_count = 1
        
        # Scatter is evaluated independently, not on paylines
        if first_symbol != ID_DIAMOND:
            for i in range(1, 5):
                if symbols_on_line[i] == first_symbol:
                    consecutive_count += 1
                else:
                    break
                    
            # Check against paytable
            if consecutive_count >= 3:
                key = (first_symbol, consecutive_count)
                if key in PAYTABLE:
                    payout = PAYTABLE[key]
                    total_win += payout
                    win_details.append({
                        "line": line_idx + 1,
                        "symbol": SYMBOL_NAMES[first_symbol],
                        "count": consecutive_count,
                        "payout": payout
                    })
                
    # 2. Evaluate Scatters (Anywhere on the board)
    scatter_count = sum(row.count(ID_DIAMOND) for row in matrix)
    bonus_triggered = scatter_count >= 3
    
    return {
        "total_win_multiplier": total_win,
        "line_wins": win_details,
        "scatters_found": scatter_count,
        "free_spins_triggered": bonus_triggered
    }

# ---------------------------------------------------------
# 5. TESTING / SIMULATION
# ---------------------------------------------------------
if __name__ == "__main__":
    print("--- SWISS SLOT ENGINE TEST ---")
    
    # Perform a single spin
    result_matrix = spin_reels()
    
    print("\n[ SPIN RESULT ]")
    for row in result_matrix:
        print("  |  ".join([f"{SYMBOL_NAMES[s]:<8}" for s in row]))
        
    print("\n[ EVALUATION ]")
    evaluation = check_wins(result_matrix)
    
    if len(evaluation["line_wins"]) > 0:
        for win in evaluation["line_wins"]:
            print(f"⭐ LINE {win['line']}: {win['count']}x {win['symbol']} = {win['payout']}x")
    else:
        print("❌ No line wins.")
        
    print(f"\n💎 Scatters Found: {evaluation['scatters_found']}")
    if evaluation['free_spins_triggered']:
        print("🎉 BONUS TRIGGERED! (FREE SPINS)")
        
    print(f"\n💰 Total Payout: {evaluation['total_win_multiplier']}x Bet")
