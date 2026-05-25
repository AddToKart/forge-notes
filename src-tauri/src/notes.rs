use serde::Serialize;
use std::path::Path;

#[derive(Debug, Clone, Serialize)]
pub struct NoteMeta {
    pub path: String,
    pub title: String,
    pub modified_at: String,
    pub created_at: String,
    pub tags: Vec<String>,
    pub word_count: usize,
}

/// Recursively list all markdown files in a directory, extracting frontmatter metadata.
pub fn list_notes(dir: &Path) -> Result<Vec<NoteMeta>, String> {
    if !dir.exists() {
        return Ok(Vec::new());
    }

    let mut notes = Vec::new();

    visit_dirs(dir, dir, &mut notes).map_err(|e| e.to_string())?;

    // Sort by modified_at descending (newest first)
    notes.sort_by(|a, b| b.modified_at.cmp(&a.modified_at));

    Ok(notes)
}

fn visit_dirs(base: &Path, dir: &Path, notes: &mut Vec<NoteMeta>) -> std::io::Result<()> {
    if dir.is_dir() {
        for entry in std::fs::read_dir(dir)? {
            let entry = entry?;
            let path = entry.path();
            if path.is_dir() {
                visit_dirs(base, &path, notes)?;
            } else if path.extension().map(|e| e == "md").unwrap_or(false) {
                if let Some(meta) = extract_metadata(base, &path) {
                    notes.push(meta);
                }
            }
        }
    }
    Ok(())
}

fn extract_metadata(base: &Path, path: &Path) -> Option<NoteMeta> {
    let content = std::fs::read_to_string(path).ok()?;
    let metadata = std::fs::metadata(path).ok()?;

    // Extract relative path
    let rel_path = path.strip_prefix(base).ok()?;
    let rel_path_str = rel_path.to_string_lossy().to_string();

    // Extract title from filename (without extension)
    let file_stem = path.file_stem()?.to_string_lossy().to_string();
    let title = extract_title(&content).unwrap_or(file_stem);

    // Extract tags from frontmatter
    let tags = extract_tags(&content);

    // Word count
    let word_count = content.split_whitespace().count();

    // Use filesystem timestamps
    let modified_at = if let Ok(modified) = metadata.modified() {
        let duration = modified
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default();
        let secs = duration.as_secs();
        // Format as ISO 8601
        let naive = chrono::DateTime::from_timestamp(secs as i64, 0)
            .map(|dt| dt.format("%Y-%m-%dT%H:%M:%S%.3fZ").to_string())
            .unwrap_or_else(|| "unknown".to_string());
        naive
    } else {
        "unknown".to_string()
    };

    let created_at = modified_at.clone(); // For now, use modified time

    Some(NoteMeta {
        path: rel_path_str,
        title,
        modified_at,
        created_at,
        tags,
        word_count,
    })
}

fn extract_title(content: &str) -> Option<String> {
    // Try YAML frontmatter title first
    if let Some(title) = extract_frontmatter_field(content, "title") {
        return Some(title);
    }

    // Fall back to first H1 heading
    for line in content.lines() {
        let trimmed = line.trim();
        if trimmed.starts_with("# ") {
            return Some(trimmed.trim_start_matches("# ").to_string());
        }
    }

    None
}

fn extract_tags(content: &str) -> Vec<String> {
    let tags_str = extract_frontmatter_field(content, "tags");
    match tags_str {
        Some(s) => {
            // Parse YAML-style list: [tag1, tag2] or multi-line list
            let s = s.trim();
            if s.starts_with('[') && s.ends_with(']') {
                let inner = &s[1..s.len() - 1];
                inner
                    .split(',')
                    .map(|t| t.trim().trim_matches('"').trim_matches('\'').to_string())
                    .filter(|t| !t.is_empty())
                    .collect()
            } else {
                // Comma or space separated
                s.split(|c: char| c == ',' || c == ' ')
                    .map(|t| t.trim().to_string())
                    .filter(|t| !t.is_empty())
                    .collect()
            }
        }
        None => Vec::new(),
    }
}

fn extract_frontmatter_field(content: &str, field: &str) -> Option<String> {
    let content = content.trim();
    if !content.starts_with("---") {
        return None;
    }

    let end = content[3..].find("---")?;
    let frontmatter = &content[3..3 + end];

    for line in frontmatter.lines() {
        let trimmed = line.trim();
        if let Some(stripped) = trimmed.strip_prefix(&format!("{}:", field)) {
            let value = stripped.trim().trim_matches('"').to_string();
            if !value.is_empty() {
                return Some(value);
            }
        }
    }

    None
}
