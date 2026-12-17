# CSV & Excel Catalog Bulk Import Format

## Overview
The bulk catalog import module allows boutique administrators to upload multiple garment designs in bulk via CSV or XLSX.

## File Specifications
- **Accepted Formats**: `.csv` (text/csv), `.xlsx` (application/vnd.openxmlformats-officedocument.spreadsheetml.sheet)
- **Max File Size**: 5 MB
- **Character Encoding**: UTF-8

## Required Columns Header

| Column Name | Type | Required | Description | Example |
| :--- | :--- | :--- | :--- | :--- |
| `name` | String (3-120 chars) | Yes | Garment design title | Royal Anarkali Suit |
| `sku` | String (Alphanumeric/hyphens) | Yes | Unique stock keeping unit | SUIT-ANAR-001 |
| `category` | String | Yes | Existing category name | Suit |
| `subcategory` | String | Yes | Existing subcategory under category | Anarkali Suit |
| `description` | String | No | Detailed styling notes | Heavy zardozi embroidered suit |
| `stitchingPrice` | Number (>= 0) | Yes | Base stitching charge (INR) | 1850.00 |
| `estimatedDays` | Integer (>= 1) | Yes | Estimated production turnaround in days | 5 |
| `imageUrl` | String (Valid URL) | No | Optional authorized hosted image URL | https://images.unsplash.com/photo-suit |

## Import Rules & Validation
1. **Category & Subcategory Matching**: The category must exist and the subcategory must be mapped to that category.
2. **SKU Uniqueness**: SKUs must be unique within the database and unique within the file.
3. **Decimal Price**: `stitchingPrice` must be a non-negative decimal value with up to 2 decimal places.
4. **All-or-Nothing vs Partial**:
   - **Preview Mode**: Returns validation report indicating which rows are valid and which have errors.
   - **Commit Mode**: By default, valid rows can be imported while errors are reported for download, or users can select atomic all-or-nothing rollback mode.
