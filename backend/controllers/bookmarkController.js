
const Bookmark = require("../models/bookmark");

// Add Bookmark
const addBookmark = async (req, res) => {
  try {
    const { questionId } = req.body;

    if (!questionId) {
      return res.status(400).json({
        success: false,
        message: "Question ID is required"
      });
    }

    const bookmark = await Bookmark.findOneAndUpdate(
      {
        userId: req.user.id,
        questionId
      },
      {
        $setOnInsert: {
          userId: req.user.id,
          questionId
        }
      },
      {
        new: true,
        upsert: true
      }
    );

    res.status(200).json({
      success: true,
      message: "Bookmark saved successfully",
      bookmark
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Unable to save bookmark"
    });
  }
};

// Get Bookmarks
const getBookmarks = async (req, res) => {
  try {
    const bookmarks = await Bookmark.find({
      userId: req.user.id
    });

    res.status(200).json({
      success: true,
      bookmarks: bookmarks.map(item => item.questionId)
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Unable to fetch bookmarks"
    });
  }
};

// Delete Bookmark
const deleteBookmark = async (req, res) => {
  try {
    await Bookmark.findOneAndDelete({
      userId: req.user.id,
      questionId: req.params.questionId
    });

    res.status(200).json({
      success: true,
      message: "Bookmark deleted successfully"
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Unable to delete bookmark"
    });
  }
};

module.exports = {
  addBookmark,
  getBookmarks,
  deleteBookmark
};
